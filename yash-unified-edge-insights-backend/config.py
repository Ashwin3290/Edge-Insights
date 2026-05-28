import os
import json
import boto3
from botocore.exceptions import ClientError
import base64
import psycopg2
import psycopg2.pool
import psycopg2.extras
import logging
from typing import Dict, Any, Optional, Tuple   
from litellm import Router
from contextlib import asynccontextmanager
import asyncio
from concurrent.futures import ThreadPoolExecutor
from enum import Enum

logger = logging.getLogger(__name__)

class ConfigType(Enum):
    """Enum to define configuration types"""
    TEAM = "team"
    AGENT = "agent"

class ModelConfig:
    def __init__(self):
        self.db_pool = None
        self.router = None
        self.executor = ThreadPoolExecutor(max_workers=10)
        self._executor_shutdown = False
        self._agent_id = None
    
    @property
    def agent_id(self) -> str:
        """Get agent ID from environment variable (cached)"""
        if self._agent_id is None:
            self._agent_id = os.getenv("AGENT_UNIQUE_ID")
            if not self._agent_id:
                raise ValueError("AGENT_UNIQUE_ID environment variable is required")
        return self._agent_id
    
    async def initialize_db_pool(self):
        """Initialize database connection pool"""
        try:
            if self._executor_shutdown:
                self.executor = ThreadPoolExecutor(max_workers=10)
                self._executor_shutdown = False

            db_host = os.getenv("LLM_CONFIG_DB_HOST")
            db_port = os.getenv("LLM_CONFIG_DB_PORT")
            db_name = os.getenv("LLM_CONFIG_DB_NAME")
            db_user = os.getenv("LLM_CONFIG_DB_USER")
            db_password = os.getenv("LLM_CONFIG_DB_PASSWORD")
            
            if not all([db_host, db_port, db_name, db_user, db_password]):
                raise ValueError("All database environment variables (LLM_CONFIG_DB_HOST, LLM_CONFIG_DB_PORT, LLM_CONFIG_DB_NAME, LLM_CONFIG_DB_USER, LLM_CONFIG_DB_PASSWORD) are required")
            
            loop = asyncio.get_event_loop()
            self.db_pool = await loop.run_in_executor(
                self.executor,
                lambda: psycopg2.pool.ThreadedConnectionPool(
                    1, 2,
                    host=db_host,
                    port=db_port,
                    database=db_name,
                    user=db_user,
                    password=db_password
                )
            )
            print("Database connection pool initialized")
        except Exception as e:
            logger.error(f"Failed to initialize database pool: {str(e)}")
            raise
    
    async def close_db_pool(self):
        """Close database connection pool"""
        if self.db_pool:
            loop = asyncio.get_event_loop()
            if not self._executor_shutdown:
                await loop.run_in_executor(self.executor, self.db_pool.closeall)
            else:
                self.db_pool.closeall()
            self.db_pool = None
            logger.info("Database connection pool closed")
    
    async def shutdown(self):
        """Fully shutdown the ModelConfig, including executor"""
        await self.close_db_pool()
        if not self._executor_shutdown:
            self.executor.shutdown(wait=True)
            self._executor_shutdown = True
            logger.info("Executor shutdown complete")
            
    def _execute_query(self, query: str, params: tuple):
        """Execute query synchronously in thread pool"""
        conn = None
        try:
            conn = self.db_pool.getconn()
            with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cursor:
                cursor.execute(query, params)
                return cursor.fetchone()
        finally:
            if conn:
                self.db_pool.putconn(conn)
    
    async def _get_agent_specific_config(self, team_id: str, agent_unique_id: str) -> Optional[Dict[str, Any]]:
        """
        Fetch agent-specific model configuration (Provider-Managed ONLY).

        Resolution:
        1. Find agent via teams_llm_config
        2. Join agents_llm_config
        3. ALWAYS fetch config from providers_llm_config

        Returns None if no agent-specific configuration exists.
        """
        if not self.db_pool:
            raise RuntimeError("Database pool not initialized")
        
        query = """
            SELECT
                m.model_code         AS selected_model,
                p.name               AS provider,
                plc.config           AS resolved_config
            FROM
                teams_llm_config     AS tlc
            JOIN
                agents_llm_config    AS alc  ON alc.agent_id = tlc.agent_id
            JOIN
                llm_models           AS m    ON m.id = alc.model_id
            JOIN
                llm_providers        AS p    ON p.id = m.provider_id
            JOIN
                providers_llm_config AS plc  ON plc.id = alc.provider_config_id
                                            AND plc.is_active = TRUE
            WHERE
                tlc.is_active           = TRUE
                AND alc.is_active       = TRUE
                AND tlc.team_id         = %s
                AND tlc.agent_unique_id = %s
                AND alc.provider_config_id IS NOT NULL
        """
        
        max_retries = 3
        retry_count = 0

        while retry_count < max_retries:
            try:
                loop = asyncio.get_event_loop()
                row = await loop.run_in_executor(
                    self.executor,
                    self._execute_query,
                    query,
                    (team_id, agent_unique_id)
                )
                
                if not row:
                    print(f"No agent-specific config found for agent_unique_id: {agent_unique_id} in team: {team_id}")
                    return None
                
                config = row["resolved_config"]

                # Decrypt if needed
                if isinstance(config, str):
                    config = await self.decrypt(config)
                    config = json.loads(config)
                
                return {
                    "config_type": ConfigType.AGENT.value,
                    "provider": row["provider"],
                    "selected_model": row["selected_model"],
                    "config": config
                }

            except psycopg2.OperationalError as e:
                retry_count += 1
                if retry_count >= max_retries:
                    logger.error(f"Failed to fetch agent model config after {max_retries} retries: {str(e)}")
                    raise
                logger.warning(f"Connection error, retrying ({retry_count}/{max_retries}): {str(e)}")
                await asyncio.sleep(2 ** retry_count)

            except Exception as e:
                logger.error(f"Failed to fetch agent model config for agent_unique_id {agent_unique_id} in team {team_id}: {str(e)}")
                raise
    
    async def _get_team_level_config(self, team_id: str) -> Dict[str, Any]:
        """
        Fetch team-level model configuration.

        Two scenarios based on key_managed_by:
          - 'Provider-Managed': use config from providers_llm_config via provider_config_id.
          - 'Self-Managed'    : use config stored directly in teams_llm_config.
        """
        if not self.db_pool:
            raise RuntimeError("Database pool not initialized")

        query = """
            SELECT
                m.model_code            AS selected_model,
                p.name                  AS provider,
                CASE
                    WHEN tlc.key_managed_by = 'Provider-Managed'
                         AND tlc.provider_config_id IS NOT NULL
                        THEN plc.config
                    ELSE tlc.config
                END                     AS resolved_config
            FROM
                teams_llm_config        AS tlc
            JOIN
                llm_models              AS m    ON m.id = tlc.model_id
            JOIN
                llm_providers           AS p    ON p.id = m.provider_id
            LEFT JOIN
                providers_llm_config    AS plc  ON plc.id = tlc.provider_config_id
                                                AND plc.is_active = TRUE
            WHERE
                tlc.is_active           = TRUE
                AND tlc.config_type     = 'team'    
                AND tlc.agent_unique_id IS NULL
                AND tlc.team_id         = %s
        """
        
        max_retries = 3
        retry_count = 0
        while retry_count < max_retries:
            try:
                loop = asyncio.get_event_loop()
                row = await loop.run_in_executor(
                    self.executor,
                    self._execute_query,
                    query,
                    (team_id,)
                )
                
                if not row:
                    raise ValueError(f"No model configuration found for team_id: {team_id}")
                
                config = row["resolved_config"]
                if isinstance(config, str):
                    config = await self.decrypt(config)
                    config = json.loads(config)
                
                return {
                    "config_type": ConfigType.TEAM.value,
                    "provider": row["provider"],
                    "selected_model": row["selected_model"],
                    "config": config
                }
            except psycopg2.OperationalError as e:
                retry_count += 1
                if retry_count >= max_retries:
                    logger.error(f"Failed to fetch team model config after {max_retries} retries: {str(e)}")
                    raise
                logger.warning(f"Connection error, retrying ({retry_count}/{max_retries}): {str(e)}")
                await asyncio.sleep(2 ** retry_count)
            except Exception as e:
                logger.error(f"Failed to fetch team model config for team {team_id}: {str(e)}")
                raise
    
    async def get_team_model_config(self, team_id: str) -> Dict[str, Any]:
        """
        Main entry point. Resolves the model config using the following hierarchy:
          1. Agent-specific config  (teams_llm_config -> agents_llm_config -> providers_llm_config)
          2. Team-level config      (teams_llm_config -> providers_llm_config if Provider-Managed)

        Args:
            team_id: The team identifier

        Returns:
            Dictionary containing config_type, provider, selected_model, and config
        """
        effective_agent_id = self.agent_id

        try:
            agent_config = await self._get_agent_specific_config(team_id, effective_agent_id)
            if agent_config:
                print(f"Using agent-specific configuration for agent: {effective_agent_id}")
                return agent_config
            
            print(f"Using team-level configuration for team: {team_id}")
            return await self._get_team_level_config(team_id)
            
        except Exception as e:
            logger.error(f"Failed to get model configuration for team {team_id}, agent {effective_agent_id}: {str(e)}")
            raise
    
    def create_router_for_config(self, provider: str, selected_model: str, model_config: Dict[str, Any]) -> Router:
        """Create a LiteLLM router for a specific model configuration"""
        try:
            provider_model = f"{provider}/{selected_model}"
            model_list = [{
                "model_name": selected_model,
                "litellm_params": {
                    "model": provider_model,
                    **model_config 
                }
            }]
            print(f"Creating router with model list: {model_list}")
            router = Router(model_list=model_list)
            print(f"Created router for model: {provider_model}")
            return router
        except Exception as e:
            logger.error(f"Failed to create router for {provider}/{selected_model}: {str(e)}")
            raise
    
    async def get_router_for_team(self, team_id: str, agent_id: Optional[str] = None) -> Tuple[Router, str]:
        """
        Get or create a router for a specific team/agent combination.

        Args:
            team_id: The team identifier
            agent_id: Optional agent identifier (not used, kept for backward compatibility)

        Returns:
            Tuple of (Router instance, selected_model name, config_type)
        """
        try:
            config_data = await self.get_team_model_config(team_id)
            
            provider       = config_data["provider"]
            selected_model = config_data["selected_model"]
            model_config   = config_data["config"]
            config_type    = config_data["config_type"]
            
            router = self.create_router_for_config(provider, selected_model, model_config)
            print(f"Router created using {config_type} configuration for team: {team_id}")
            return router, selected_model, config_type
            
        except Exception as e:
            logger.error(f"Failed to get router for team {team_id}: {str(e)}")
            raise

    async def create_kms_client(self):
        """Create and return a KMS client"""
        return boto3.client('kms', region_name=os.getenv("AWS_REGION"))
    
    async def decrypt(self, ciphertext: str) -> str:
        """
        Decrypt data using AWS KMS.

        Args:
            ciphertext: Base64 encoded encrypted data

        Returns:
            Decrypted plaintext as string
        """
        try:
            kms_client = await self.create_kms_client()
            key_id = os.getenv("AWS_KMS_KEY_ID_ARN")
            
            ciphertext_blob = base64.b64decode(ciphertext)
            decrypt_params = {'CiphertextBlob': ciphertext_blob}
            if key_id:
                decrypt_params['KeyId'] = key_id
            
            response = kms_client.decrypt(**decrypt_params)
            return response['Plaintext'].decode('utf-8')
            
        except ClientError as e:
            logger.error(f"AWS KMS Decryption Error: {e}")
            raise


# Global instance
model_config = ModelConfig()

@asynccontextmanager
async def get_model_config():
    """Context manager for model configuration"""
    try:
        if not model_config.db_pool:
            await model_config.initialize_db_pool()
        yield model_config
    except Exception as e:
        logger.error(f"Error in model config context: {str(e)}")
        raise
    finally:
        pass  # Keep connection pool alive for reuse

async def initialize_config():
    """Initialize the global model configuration"""
    await model_config.initialize_db_pool()

async def cleanup_config():
    """Cleanup the global model configuration"""
    await model_config.shutdown()
