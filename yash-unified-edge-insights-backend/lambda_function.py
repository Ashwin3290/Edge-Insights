import os
import logging
from mangum import Mangum
from typing import Dict, Any, Optional
from pydantic import BaseModel
from dotenv import load_dotenv
load_dotenv()

# Initialize OpenTelemetry tracing FIRST!
from utils.tracing import setup_tracing, instrument_fastapi_app, flush_traces
setup_tracing()

from urllib.parse import quote_plus
from contextlib import asynccontextmanager
from fastapi import FastAPI, HTTPException, Header, Request
from fastapi.exceptions import HTTPException as FastAPIHTTPException
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from middleware.auth_middleware import KeycloakAuthMiddleware
from middleware.xray_tracing_middleware import XRayTracingMiddleware

# Import the chatbot class (make sure the path is correct)
from main import SupabaseReActChatbot

from utils.kafka import create_event_logger, create_response_logger
from utils.event_messages import EventMessages
from utils.error_capture import capture_http_error_details, capture_validation_error

# Configure logging
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

# Pydantic model for request
class QueryRequest(BaseModel):
    user_input: str
    user_metadata: str = None  # Add user_metadata field

# Pydantic model for response
class QueryResponse(BaseModel):
    success: bool
    user_prompt: str
    sql_query: str
    llm_natural_language_response: str
    out_of_scope: bool = False

# Global chatbot instance
chatbot = None

@asynccontextmanager
async def lifespan(app: FastAPI):
    """
    Manage the lifespan of the FastAPI application.
    Startup logic runs before yield, shutdown logic runs after yield.
    """
    global chatbot
    
    # Startup logic
    logger.info("Starting up chatbot...")
    
    # Configuration
    SUPABASE_URL = os.getenv("SUPABASE_URL")
    SUPABASE_PASSWORD = os.getenv("SUPABASE_PASSWORD")
    SUPABASE_PASSWORD = quote_plus(SUPABASE_PASSWORD)
    GOOGLE_API_KEY = os.getenv("GOOGLE_API_KEY")

    try:
        chatbot = SupabaseReActChatbot(
            supabase_url=SUPABASE_URL,
            supabase_password=SUPABASE_PASSWORD,
            google_api_key=GOOGLE_API_KEY
        )
        logger.info("✅ Chatbot initialized successfully on startup.")
    except Exception as e:
        logger.error(f"❌ Failed to initialize chatbot on startup: {e}")
        raise
    
    yield
    
    # Shutdown logic
    logger.info("Shutting down chatbot...")
    chatbot = None
    logger.info("✅ Chatbot shutdown complete.")


# Initialize FastAPI app with lifespan
app = FastAPI(
    title="ReAct Chatbot API",
    description="API for querying Electronics Manufacturing database using ReAct Agent",
    version="1.0.0",
    lifespan=lifespan
)

# Instrument FastAPI for tracing
instrument_fastapi_app(app)

# Exception handlers
@app.exception_handler(FastAPIHTTPException)
async def fastapi_http_exception_handler(request: Request, exc: FastAPIHTTPException):
    error_details = {"message": exc.detail, "status_code": exc.status_code}
    capture_http_error_details(exc.status_code, error_details)
    return JSONResponse(
        status_code=exc.status_code,
        content={"success": False, "message": exc.detail},
    )

@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    capture_validation_error(exc.errors())
    return JSONResponse(
        status_code=422,
        content={"success": False, "message": "Validation error", "details": exc.errors()},
    )

# Add middlewares (order matters - last added runs first)
app.add_middleware(KeycloakAuthMiddleware)
SERVICE_NAME = os.getenv("OTEL_SERVICE_NAME", "edgeinsights-backend")
app.add_middleware(XRayTracingMiddleware, service_name=SERVICE_NAME)


@app.get("/")
async def root():
    """Root endpoint with API information."""
    return {
        "message": "ReAct Chatbot API is running",
        "endpoints": {
            "query": "/api/query (POST)",
            "metadata": "/api/metadata (GET/POST)",
            "health": "/health (GET)"
        }
    }

@app.get("/health")
async def health_check():
    """Health check endpoint."""
    return {
        "status": "healthy",
        "chatbot_initialized": chatbot is not None
    }


@app.api_route("/api/metadata", methods=["GET", "POST"])
async def get_metadata(
    authorization: Optional[str] = Header(None)
) -> Dict[str, Any]:
    """
    Get database metadata including tables and columns.
    
    Args:
        authorization: Optional authorization token from header
        
    Returns:
        Dictionary with database metadata summary
        
    Raises:
        HTTPException: If chatbot is not initialized or metadata retrieval fails
    """
    if chatbot is None:
        logger.error("Chatbot is not initialized")
        raise HTTPException(status_code=500, detail="Chatbot is not initialized")
    
    try:
        logger.info("Fetching database metadata...")
        
        # Get database summary from chatbot
        metadata_summary = chatbot.get_database_summary()
        
        logger.info(f"Metadata fetched successfully: {len(metadata_summary)} characters")
        
        return {
            "success": True,
            "user_prompt": "Database metadata request",
            "sql_query": "N/A - Metadata query (no SQL execution needed)",
            "llm_natural_language_response": metadata_summary,
            "out_of_scope": False,
            "is_metadata": True
        }
        
    except Exception as e:
        logger.error(f"Error fetching metadata: {e}", exc_info=True)
        raise HTTPException(
            status_code=500,
            detail=f"Error fetching metadata: {str(e)}"
        )


@app.post("/api/query", response_model=QueryResponse)
async def query_database(
    request: QueryRequest,
    authorization: Optional[str] = Header(None)
) -> Dict[str, Any]:
    """
    Query the database using the ReAct agent.
    
    Args:
        request: QueryRequest object containing user_input
        authorization: Optional authorization token from header
        
    Returns:
        QueryResponse with user_prompt, sql_query, and llm_natural_language_response
        
    Raises:
        HTTPException: If chatbot is not initialized or query processing fails
    """
    
    # Create event logger for this request
    event_logger = create_event_logger()
    # Create response logger for this request
    # response_logger = create_response_logger()

    if chatbot is None:
        logger.error("Chatbot is not initialized")
        # Log error event
        event_logger.log_error(
            EventMessages.ERROR_SYSTEM_ERROR, "Chatbot not initialized", authorization
        )
        raise HTTPException(status_code=500, detail="Chatbot is not initialized")

    user_input = request.user_input.strip()
    
    print(f"[REQUEST DEBUG] user_input: {user_input}")
    print(f"[REQUEST DEBUG] user_metadata: {request.user_metadata}")
    print(f"[REQUEST DEBUG] user_metadata type: {type(request.user_metadata)}")

    if not user_input:
        # Log validation error event
        event_logger.log_error(
            EventMessages.ERROR_INVALID_INPUT, "Empty user input", authorization
        )
        raise HTTPException(status_code=400, detail="user_input cannot be empty")
    
    # TRACING: Add message_id
    try:
        if request.user_metadata:
            import json
            from opentelemetry import trace
            
            user_metadata_dict = json.loads(request.user_metadata)
            message_id = user_metadata_dict.get("message_id")
            print(f"[TRACING DEBUG] Extracted message_id: {message_id}")
            
            if message_id:
                span = trace.get_current_span()
                
                if span and span.is_recording():
                    span.set_attribute('message_id', str(message_id))
                    print(f"[TRACING DEBUG] Set OTEL span attribute message_id={message_id}")
                
                request.state.message_id = str(message_id)
                print(f"✅ Set message_id on request.state: {message_id}")
    except Exception as e:
        print(f"[TRACING ERROR] {e}")
    
    try:
        logger.info(f"Processing query: {user_input}")

        # Send task received event
        event_logger.log_event(EventMessages.TASK_RECEIVED, authorization)

        # Send task execution start event
        event_logger.log_event(EventMessages.SQL_EXECUTION_STARTING, authorization)

        # Log query analysis event
        event_logger.log_event(EventMessages.QUERY_ANALYSIS_START, authorization)

        # Log SQL generation event
        event_logger.log_event(EventMessages.SQL_GENERATION_START, authorization)

        # Extract detailed data from the agent
        extracted_data = chatbot.process_and_extract_details(user_input, authorization)

        # Log SQL execution event
        event_logger.log_event(EventMessages.SQL_EXECUTION, authorization)

        # Format the response
        response = QueryResponse(
            success=extracted_data['agent_response'] is not None,
            user_prompt=extracted_data['user_prompt'],
            sql_query=extracted_data['sql_query'],
            llm_natural_language_response=extracted_data['agent_response'],
            out_of_scope=extracted_data.get('out_of_scope', False)
        )

        logger.info(f"Query processed successfully. SQL: {extracted_data['sql_query'][:100]}...")

        # Send SQL generation success event
        event_logger.log_event(EventMessages.SUCCESS_SQL_GENERATED, authorization)

        # Send task completion event
        event_logger.log_event(EventMessages.SUCCESS_TASK_COMPLETED, authorization)

        return response
        
    except Exception as e:
        logger.error(f"Error processing query: {e}", exc_info=True)

        # Send error event
        event_logger.log_error(
            EventMessages.ERROR_TASK_FAILED, "Unexpected error", authorization
        )

        raise HTTPException(
            status_code=500,
            detail=f"Error processing query: {str(e)}"
        )

_mangum_handler = Mangum(app)

def handler(event, context):
    """
    Lambda handler that wraps Mangum with trace flushing.
    CRITICAL: Ensures traces are flushed before Lambda freezes.
    """
    try:
        response = _mangum_handler(event, context)
        return response
    finally:
        flush_traces(timeout_millis=5000)