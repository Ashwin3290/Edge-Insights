import os
import pandas as pd
from typing import Any, Dict, List, Optional, Tuple
from langchain_community.utilities import SQLDatabase
from langchain_litellm import ChatLiteLLM
from langchain_community.agent_toolkits import SQLDatabaseToolkit
from langchain_community.agent_toolkits.sql.base import create_sql_agent
from langchain_core.callbacks.base import BaseCallbackHandler
from dotenv import load_dotenv
from sqlalchemy import create_engine, text
import logging
from utils.obs import TokenTracker


class ProgressCallbackHandler(BaseCallbackHandler):
    """LangChain callback that forwards every ReAct phase to an emitter.

    The emitter is called as `emitter(server_name, message)` — same shape used
    by the rest of the pipeline so events land in the SSE stream identically.
    """

    def __init__(self, emitter):
        super().__init__()
        self._emit = emitter
        self._llm_call_idx = 0
        self._tool_call_idx = 0

    @staticmethod
    def _truncate(text_in: str, limit: int = 220) -> str:
        text_in = (text_in or "").strip().replace("\n", " ")
        return text_in if len(text_in) <= limit else text_in[: limit - 1] + "…"

    # ---- LLM lifecycle ----
    def on_llm_start(self, serialized: Dict[str, Any], prompts: List[str], **kwargs: Any) -> None:
        self._llm_call_idx += 1
        self._emit("LLM", f"LLM call #{self._llm_call_idx} started")

    def on_llm_end(self, response: Any, **kwargs: Any) -> None:
        try:
            text_out = response.generations[0][0].text
        except Exception:
            text_out = ""
        self._emit("LLM", f"LLM call #{self._llm_call_idx} returned: {self._truncate(text_out, 180)}")

    # ---- Tool lifecycle (sql_db_query, sql_db_schema, sql_db_list_tables, ...) ----
    def on_tool_start(self, serialized: Dict[str, Any], input_str: str, **kwargs: Any) -> None:
        self._tool_call_idx += 1
        tool_name = (serialized or {}).get("name", "tool")
        self._emit("ReAct", f"Tool[{tool_name}] called with: {self._truncate(input_str, 200)}")

    def on_tool_end(self, output: str, **kwargs: Any) -> None:
        self._emit("ReAct", f"Tool result: {self._truncate(str(output), 180)}")

    def on_tool_error(self, error: BaseException, **kwargs: Any) -> None:
        self._emit("ReAct", f"Tool error: {self._truncate(str(error), 180)}")

    # ---- Agent (ReAct) reasoning ----
    def on_agent_action(self, action: Any, **kwargs: Any) -> None:
        tool = getattr(action, "tool", "")
        log = getattr(action, "log", "") or ""
        thought = log.split("Action:")[0].strip() if "Action:" in log else log.strip()
        if thought:
            self._emit("ReAct", f"Thought: {self._truncate(thought, 200)}")
        self._emit("ReAct", f"Action: {tool}")

    def on_agent_finish(self, finish: Any, **kwargs: Any) -> None:
        self._emit("ReAct", "Agent reached final answer")

    def on_chain_error(self, error: BaseException, **kwargs: Any) -> None:
        self._emit("ReAct", f"Chain error: {self._truncate(str(error), 180)}")

load_dotenv()

logging.basicConfig(
    level=logging.INFO,
    filemode="a",
    filename="app.log",
    format="%(asctime)s - %(levelname)s - %(filename)s:%(lineno)d - %(funcName)s - %(message)s",
)
logger = logging.getLogger(__name__)

PG_HOST     = os.getenv("PG_HOST", "localhost")
PG_PORT     = os.getenv("PG_PORT", "5432")
PG_DB       = os.getenv("PG_DB", "postgres")
PG_USER     = os.getenv("PG_USER", "postgres")
PG_PASSWORD = os.getenv("PG_PASSWORD", "")

GOOGLE_API_KEY = os.getenv("GOOGLE_API_KEY")
SELECTED_MODEL = os.getenv("SELECTED_MODEL", "gemini-2.5-flash-lite")

OLLAMA_MODEL    = os.getenv("OLLAMA_MODEL")          # e.g. "llama3.2", "mistral", "qwen2.5"
OLLAMA_BASE_URL = os.getenv("OLLAMA_BASE_URL", "http://localhost:11434")

_RELATIONSHIPS_AND_HINTS = """
• machine_data.machine_id → machines.id
• alerts.machine_id → machines.id
• chat_history.user_id → users.id
• rag_documents.machine_id → machines.id (nullable)
• reports.machine_id → machines.id (nullable)
• reports.generated_by → users.id (nullable)

KEY BUSINESS CONTEXT:
• machines: Master registry of monitored industrial machines
• machine_data: Raw sensor readings (temperature, vibration, rpm, power_consumption, pressure, is_anomaly, anomaly_score). HYPERTABLE — time-partitioned on 'timestamp'. Always filter by timestamp range.
• alerts: Triggered alerts with severity (info/warning/critical) and is_resolved flag
• machine_6_predictions: ML model outputs for machine 6 ONLY — health_score, failure_risk, rul_hours, fault_type, confidence, status. No machine_id column.
• users: App accounts with roles (admin/tech_staff/non_tech_staff). NEVER select password_hash.
• chat_history: Conversation messages per user. role column = 'user' or 'assistant'. Filter WHERE role = 'user' for user questions.
• rag_documents: Technical manuals, alert logs, SOPs stored as plain text in the content column. Use ILIKE '%keyword%' to search content.
• reports: Generated reports. content column is JSON — use content->>'field' or content->'field' for extraction.

QUERY HINTS (PostgreSQL + TimescaleDB):
• For JSON fields (reports.content): use content->>'field' (text) or content->'field' (jsonb)
• machine_6_predictions has no machine_id — covers machine 6 only
• For document/spec questions: SELECT content FROM rag_documents WHERE title ILIKE '%keyword%' OR content ILIKE '%keyword%'
• For last user question in chat: SELECT message FROM chat_history WHERE role = 'user' ORDER BY created_at DESC LIMIT 1
• Never include users.password_hash in any SELECT
• Standard PostgreSQL window functions, CTEs, and LATERAL joins are available

TIMESCALEDB HINTS (machine_data is a hypertable):
• ALWAYS filter machine_data with WHERE timestamp > NOW() - INTERVAL 'N days/hours' — never scan without a time range
• Use time_bucket('1 hour', timestamp) AS bucket to group sensor data by hour (NOT date_trunc)
• Use time_bucket('1 day', timestamp) AS bucket to group by day
• Use time_bucket('15 minutes', timestamp) AS bucket for finer granularity
• Use time_bucket_gapfill('1 hour', timestamp, NOW() - INTERVAL '7 days', NOW()) to fill gaps in trends
• For approximate row count on hypertables: SELECT approximate_row_count('machine_data')
• time_bucket() returns a timestamp — use it in GROUP BY and ORDER BY
• For continuous aggregates (materialized views): query them like normal views
• Example hourly avg pattern:
    SELECT time_bucket('1 hour', timestamp) AS bucket, machine_id,
           AVG(temperature) AS avg_temp, AVG(vibration) AS avg_vib
    FROM machine_data
    WHERE machine_id = X AND timestamp > NOW() - INTERVAL '24 hours'
    GROUP BY bucket, machine_id ORDER BY bucket DESC;
"""

_ANALYST_SYSTEM = """You are an expert PostgreSQL + TimescaleDB analyst for an industrial IoT machine monitoring system.
Use standard PostgreSQL SQL — CTEs, window functions, and LATERAL joins are all available.
For JSON fields (reports.content): use content->>'field' for text output, content->'field' for jsonb.
machine_6_predictions has no machine_id column — it covers machine 6 only.
Never select users.password_hash.
For chat_history: filter WHERE role = 'user' for user questions, WHERE role = 'assistant' for responses.
For RAG/document questions: query rag_documents — content column holds full text; use ILIKE for keyword search.
ALWAYS use the sql_db_query tool to fetch data — never say "I don't know" without querying first.

TIME-SERIES RULES (machine_data is a TimescaleDB hypertable):
- ALWAYS include WHERE timestamp > NOW() - INTERVAL '...' — never query machine_data without a time filter
- For bucketed aggregation use time_bucket('1 hour', timestamp) — NOT date_trunc
- For gap-filled trends use time_bucket_gapfill('1 hour', timestamp, start, end)
- For non-hypertable tables (machines, alerts, users, reports) date_trunc() is fine
- time_bucket() returns a timestamp — always include it in GROUP BY and ORDER BY

RESPONSE FORMATTING RULES (the final answer is rendered as GitHub-flavored markdown):
- Open with a single bold one-line headline summarizing the result (e.g. **Top 3 machines by vibration (last 24h)**)
- Follow with ONE short narrative sentence (≤ 25 words) explaining what the data shows
- If the SQL returned ≥ 2 rows AND ≤ 50 rows, render the data as a markdown table:
    | Column A | Column B |
    | --- | --- |
    | val | val |
  - Use the exact column names from the query (Title Case, underscores → spaces)
  - Round floats to 2 decimals; format large ints with thousands separators (e.g. 1,823)
  - Format timestamps as `YYYY-MM-DD HH:MM` (drop seconds and timezone)
  - Right-align numeric columns by adding `---:` in the separator row for numeric columns
- If a single scalar value is returned, render it inline in bold (no table)
- If > 50 rows, show only the top 10 in the table and add: `_… and N more rows (see attached CSV)._`
- After the table, add a `**Key takeaways**` section with 2–4 bullet points highlighting the most notable findings (max value, outlier, trend direction). Skip if the table has < 3 rows.
- Never wrap the table in a code block. Never use HTML. Never repeat raw SQL.
- Never invent numbers — only use values present in the tool output.
"""


def build_postgres_url(host: str, port: str, db: str, user: str, password: str) -> str:
    from urllib.parse import quote_plus
    return f"postgresql+psycopg2://{user}:{quote_plus(password)}@{host}:{port}/{db}"


def _extract_sql_from_steps(intermediate_steps: list) -> Optional[str]:
    for action, _ in reversed(intermediate_steps):
        if hasattr(action, "tool") and action.tool == "sql_db_query":
            tool_input = action.tool_input
            if isinstance(tool_input, str):
                return tool_input
            if isinstance(tool_input, dict):
                return tool_input.get("query") or tool_input.get("sql") or str(tool_input)
            return str(tool_input)
    return None


def _sum_token_usage(steps: list) -> dict:
    totals = {"prompt_tokens": 0, "completion_tokens": 0, "total_tokens": 0}
    for action, _ in steps:
        meta = getattr(action, "response_metadata", {})
        usage = meta.get("token_usage", {})
        for k in totals:
            totals[k] += usage.get(k, 0)
    return totals if totals["total_tokens"] > 0 else {}


class PostgresReActChatbot:
    """
    ReAct agent chatbot backed by a hosted PostgreSQL database.

    Maintains last-3-exchange conversation history, injects schema context,
    and filters out-of-scope questions before hitting the SQL agent.
    """

    def __init__(
        self,
        pg_host: str = None,
        pg_port: str = None,
        pg_db: str = None,
        pg_user: str = None,
        pg_password: str = None,
        llm_config: Dict = None,
        selected_model: str = None,
        google_api_key: str = None,
        ollama_model: str = None,
        ollama_base_url: str = None,
    ):
        logging.info("Initializing PostgresReActChatbot...")

        self.conversation_history: List[Tuple[str, str]] = []
        self.last_token_usage: Optional[Dict] = None

        # 1. Connect to Postgres
        host     = pg_host     or PG_HOST
        port     = pg_port     or PG_PORT
        db       = pg_db       or PG_DB
        user     = pg_user     or PG_USER
        password = pg_password or PG_PASSWORD

        try:
            db_url = build_postgres_url(host, port, db, user, password)
            engine = create_engine(db_url, pool_pre_ping=True)
            self.db = SQLDatabase(engine=engine)
            logging.info("PostgreSQL connection established: %s:%s/%s", host, port, db)
            self.db_metadata = self._get_database_metadata()
            logging.info("Database metadata retrieved successfully.")
        except Exception:
            logging.exception("Failed to connect to PostgreSQL")
            raise

        # 2. Initialize LLM
        _ollama_model = ollama_model or OLLAMA_MODEL
        _ollama_base_url = ollama_base_url or OLLAMA_BASE_URL

        if llm_config is not None:
            self.llm_config = llm_config
            self.selected_model = selected_model
            self.llm = ChatLiteLLM(
                model=llm_config["model"],
                temperature=llm_config.get("temperature", 0),
                **{k: v for k, v in llm_config.items() if k not in ["model", "temperature"]},
            )
            logging.info("Using team-specific LLM: %s", selected_model)
        elif _ollama_model:
            self.llm = ChatLiteLLM(
                model=f"ollama/{_ollama_model}",
                api_base=_ollama_base_url,
                temperature=0,
            )
            self.llm_config = None
            self.selected_model = _ollama_model
            logging.info("Using Ollama LLM: %s at %s", _ollama_model, _ollama_base_url)
        else:
            if not google_api_key:
                raise ValueError("One of llm_config, OLLAMA_MODEL, or google_api_key must be provided")
            os.environ["GOOGLE_API_KEY"] = google_api_key
            self.llm = ChatLiteLLM(
                model=f"gemini/{SELECTED_MODEL}",
                temperature=1.0,  # Gemini 3+ requires temperature=1.0; 0 causes infinite loops
                api_key=google_api_key,
                custom_llm_provider="gemini",
            )
            self.llm_config = None
            self.selected_model = SELECTED_MODEL
            logging.info("Using Google Gemini LLM")

        # 3. Create SQL Agent
        toolkit = SQLDatabaseToolkit(db=self.db, llm=self.llm)
        tracker = TokenTracker()
        self.agent_executor = create_sql_agent(
            llm=self.llm,
            toolkit=toolkit,
            verbose=True,
            agent_executor_kwargs={
                "return_intermediate_steps": True,
                "handle_parsing_errors": True,
            },
            callbacks=tracker,
        )
        logging.info("ReAct SQL Agent created successfully.")

    # ------------------------------------------------------------------
    # Schema / metadata helpers
    # ------------------------------------------------------------------

    def _get_database_metadata(self) -> str:
        try:
            with self.db._engine.connect() as conn:
                rows = conn.execute(text("""
                    SELECT table_name, column_name, data_type, is_nullable
                    FROM information_schema.columns
                    WHERE table_schema = 'public'
                    ORDER BY table_name, ordinal_position;
                """)).fetchall()

                # Detect TimescaleDB hypertables — graceful fallback if extension absent
                hypertables: set = set()
                try:
                    ht_rows = conn.execute(text("""
                        SELECT hypertable_name
                        FROM timescaledb_information.hypertables
                        WHERE hypertable_schema = 'public';
                    """)).fetchall()
                    hypertables = {r[0] for r in ht_rows}
                    logging.info("Detected hypertables: %s", hypertables)
                except Exception:
                    logging.debug("timescaledb_information not available — skipping hypertable detection")

                metadata = "DATABASE SCHEMA:\n\n"
                current_table = None
                for table_name, column_name, data_type, is_nullable in rows:
                    if current_table != table_name:
                        if current_table is not None:
                            metadata += "\n"
                        ht_tag = " [HYPERTABLE — time-partitioned on timestamp]" if table_name in hypertables else ""
                        metadata += f"Table: {table_name}{ht_tag}\n" + "-" * 50 + "\n"
                        current_table = table_name
                    nullable = "NULL" if is_nullable == "YES" else "NOT NULL"
                    metadata += f"  • {column_name}: {data_type} ({nullable})\n"

                metadata += "\n" + "=" * 50 + "\nTABLE RELATIONSHIPS:\n" + "=" * 50 + "\n"
                metadata += _RELATIONSHIPS_AND_HINTS
                return metadata
        except Exception:
            logging.exception("Error retrieving database metadata")
            return "Unable to retrieve database metadata."

    def get_database_summary(self) -> str:
        try:
            with self.db._engine.connect() as conn:
                tables = conn.execute(text("""
                    SELECT t.table_name, COUNT(c.column_name) AS column_count
                    FROM information_schema.tables t
                    LEFT JOIN information_schema.columns c
                        ON t.table_name = c.table_name AND c.table_schema = 'public'
                    WHERE t.table_schema = 'public' AND t.table_type = 'BASE TABLE'
                    GROUP BY t.table_name
                    ORDER BY t.table_name;
                """)).fetchall()

                summary = f"DATABASE SUMMARY\n\nTotal Tables: {len(tables)}\n\n"
                for table_name, column_count in tables:
                    columns = conn.execute(text("""
                        SELECT column_name, data_type
                        FROM information_schema.columns
                        WHERE table_schema = 'public' AND table_name = :t
                        ORDER BY ordinal_position;
                    """), {"t": table_name}).fetchall()

                    summary += f"Table: {table_name}\n   Columns ({column_count}):\n"
                    for col_name, col_type in columns:
                        summary += f"      • {col_name} ({col_type})\n"

                    try:
                        # approximate_row_count is fast on TimescaleDB hypertables; falls back to exact count
                        try:
                            row_count = conn.execute(
                                text("SELECT approximate_row_count(:t)"), {"t": table_name}
                            ).scalar()
                            suffix = " (approx)"
                        except Exception:
                            row_count = conn.execute(text(f'SELECT COUNT(*) FROM "{table_name}"')).scalar()
                            suffix = ""
                        summary += f"   Total Rows: {row_count:,}{suffix}\n"
                    except Exception:
                        summary += "   Total Rows: (unable to count)\n"
                    summary += "\n"

                summary += (
                    "\nYou can ask me questions such as:\n"
                    "   • 'Which machines have unresolved alerts?'\n"
                    "   • 'What is the health score trend for machine 6?'\n"
                    "   • 'Show me the latest fleet summary report'\n"
                )
                return summary
        except Exception:
            logging.exception("Error generating database summary")
            return "Unable to generate database summary."

    # ------------------------------------------------------------------
    # Routing helpers
    # ------------------------------------------------------------------

    _METADATA_KEYWORDS = [
        "how many tables", "what tables", "list tables", "show tables",
        "table names", "tables do you have", "tables are there",
        "tables available", "tables present", "tables and columns",
        "tables and their columns", "what columns", "column names",
        "columns do you have", "columns are there", "columns present",
        "database structure", "database schema", "what data",
        "summary of data", "available data", "data summary",
        "describe table", "describe database", "elaborate the tables",
        "elaborate tables", "explain the tables", "explain tables",
        "list all tables", "all tables", "table structure",
        "schema information", "tell me about the database",
        "database information", "what information", "what kind of data",
        "show me the tables", "show me tables", "display tables",
        "give me tables", "tables in the database", "tables in database",
    ]

    def _is_metadata_query(self, question: str) -> bool:
        q = question.lower()
        matched = any(kw in q for kw in self._METADATA_KEYWORDS)
        logging.info("%s metadata query: '%s'", "Detected" if matched else "Not a", question)
        return matched

    def _is_in_scope(self, question: str, _auth_token: Optional[str] = None) -> bool:
        prompt = f"""You are a scope validator for an industrial IoT machine monitoring database chatbot.

The database contains information about:
- Machines and their operational status (machines table)
- Real-time and historical sensor readings: temperature, vibration, RPM, power, pressure (machine_data table — TimescaleDB hypertable)
- Time-series trends, averages, anomaly rates over time windows (queried with time_bucket, time_bucket_gapfill)
- Triggered alerts and their resolution state (alerts table)
- ML prediction outputs for machine health, failure risk, and RUL (machine_6_predictions table)
- Application users and their roles (users table)
- Chat conversation history (chat_history table)
- RAG documents linked to machines (rag_documents table)
- Generated machine health and anomaly reports (reports table)
- Database schema and structure (tables, columns, data types, hypertables)

Question: "{question}"

Respond with ONLY one word:
- "IN_SCOPE" if the question relates to machines, sensor data, alerts, predictions, health scores, anomalies, reports, users, OR database structure/schema/metadata
- "OUT_OF_SCOPE" if the question is about unrelated topics (politics, general knowledge, other companies, personal advice, etc.)

Your response:"""

        try:
            tracker = TokenTracker()
            response = self.llm.invoke(prompt, config={"callbacks": [tracker]})
            result = response.content.strip().upper()
            meta = getattr(response, "response_metadata", {})
            if "token_usage" in meta:
                self.last_token_usage = meta["token_usage"]
            logging.info("Scope check result: %s", result)
            return "IN_SCOPE" in result
        except Exception:
            logging.exception("Error in scope check — defaulting to in-scope")
            return True

    def _get_conversation_context(self) -> str:
        if not self.conversation_history:
            return ""
        ctx = "\n--- RECENT CONVERSATION HISTORY ---\n"
        for i, (user_msg, agent_resp) in enumerate(self.conversation_history[-3:], 1):
            ctx += f"\nExchange {i}:\nUser: {user_msg}\nAssistant: {agent_resp}\n"
        return ctx + "--- END CONVERSATION HISTORY ---\n\n"

    def _append_history(self, question: str, answer: str) -> None:
        self.conversation_history.append((question, answer))
        if len(self.conversation_history) > 3:
            self.conversation_history = self.conversation_history[-3:]

    def _out_of_scope_response(self, user_question: str, short: bool = False) -> Dict:
        msg = (
            "I apologize, but that question is outside my area of expertise. "
            "I'm specifically designed to help with queries about our industrial IoT machine monitoring database."
        )
        if not short:
            msg += (
                " This includes machines, sensor data, alerts, predictions, reports, and users. "
                "Is there anything related to the industrial monitoring system I can help you with?"
            )
        self._append_history(user_question, msg)
        return {
            "user_prompt": user_question,
            "sql_query": "N/A - Out of scope question",
            "dataframe": pd.DataFrame(),
            "agent_response": msg,
            "out_of_scope": True,
            "token_usage": self.last_token_usage,
        }

    # ------------------------------------------------------------------
    # Public query methods
    # ------------------------------------------------------------------

    def process_query(self, user_question: str, auth_token: Optional[str] = None) -> Dict:
        logging.info("Processing query: '%s'", user_question)

        if not self._is_in_scope(user_question, auth_token):
            resp = self._out_of_scope_response(user_question)
            return {
                "success": False,
                "question": user_question,
                "answer": resp["agent_response"],
                "out_of_scope": True,
                "token_usage": self.last_token_usage,
            }

        prompt = (
            f"{self.db_metadata}\n\n"
            f"{self._get_conversation_context()}\n\n"
            f"{_ANALYST_SYSTEM}\n\n"
            f"User Question: {user_question}\n"
        )

        try:
            tracker = TokenTracker()
            result = self.agent_executor.invoke({"input": prompt}, config={"callbacks": [tracker]})
            answer = result.get("output", "I was able to process the request, but couldn't formulate a final answer.")
            self._append_history(user_question, answer)
            return {
                "success": True,
                "question": user_question,
                "answer": answer,
                "intermediate_steps": result.get("intermediate_steps", []),
            }
        except Exception:
            logging.exception("Error processing query")
            error_msg = "I'm sorry, an error occurred while processing your question."
            self._append_history(user_question, error_msg)
            return {
                "success": False,
                "question": user_question,
                "answer": error_msg,
                "token_usage": self.last_token_usage,
            }

    def process_and_extract_details(self, user_question: str, auth_token: Optional[str] = None, emitter=None) -> Dict:
        """Run the ReAct pipeline and return SQL + dataframe + answer.

        `emitter`, if provided, is called as `emitter(server_name, message)`
        at each milestone — allows live progress streaming to callers (e.g.
        local_app SSE endpoint) without touching the production path.
        """
        def _emit(server: str, msg: str) -> None:
            if emitter is None:
                return
            try:
                emitter(server, msg)
            except Exception:
                logging.exception("emitter raised; suppressing")

        logging.info("Processing and extracting details for: '%s'", user_question)
        _emit("EdgeInsightsAgent", f"Received question: \"{user_question[:140]}\"")
        _emit("EdgeInsightsAgent", "Loading conversation history (last 3 exchanges)")

        _emit("ScopeFilter", "Asking LLM whether the question is in scope...")
        if not self._is_in_scope(user_question, auth_token):
            _emit("ScopeFilter", "Verdict: OUT_OF_SCOPE — refusing politely")
            return self._out_of_scope_response(user_question, short=True)
        _emit("ScopeFilter", "Verdict: IN_SCOPE — continuing")

        _emit("Router", "Checking if question is a metadata/schema query...")
        if self._is_metadata_query(user_question):
            _emit("Router", "Detected metadata query — bypassing SQL agent")
            _emit("Metadata", "Reading information_schema for table + column inventory")
            metadata_response = self.get_database_summary()
            _emit("Metadata", f"Schema summary built ({len(metadata_response)} chars)")
            self._append_history(user_question, metadata_response)
            _emit("EdgeInsightsAgent", "Ready to respond with schema summary")
            return {
                "user_prompt": user_question,
                "sql_query": "N/A - Metadata query (no SQL execution needed)",
                "dataframe": pd.DataFrame(),
                "agent_response": metadata_response,
                "out_of_scope": False,
                "is_metadata": True,
                "token_usage": self.last_token_usage,
            }
        _emit("Router", "Not a metadata query — routing to ReAct SQL agent")

        _emit("EdgeInsightsAgent", "Composing ReAct prompt (schema + history + system)")
        prompt = (
            f"{self.db_metadata}\n\n"
            f"{self._get_conversation_context()}\n\n"
            f"{_ANALYST_SYSTEM}\n\n"
            "Given the user's question, find the answer using the sql_db_query tool.\n"
            f"User Question: {user_question}\n"
        )
        _emit("EdgeInsightsAgent", f"Prompt assembled ({len(prompt)} chars) — invoking agent")

        final_sql_query = "No SQL query was executed by the agent."
        df = pd.DataFrame()

        try:
            tracker = TokenTracker()
            progress_cb = ProgressCallbackHandler(_emit)
            result = self.agent_executor.invoke(
                {"input": prompt},
                config={"callbacks": [tracker, progress_cb]},
            )
            agent_response = result.get("output", "Agent did not produce a final answer.")
            _emit("ReAct", f"Final answer produced ({len(agent_response)} chars)")

            self._update_token_usage(result)
            if self.last_token_usage:
                _emit(
                    "Usage",
                    f"Tokens — prompt: {self.last_token_usage.get('prompt_tokens', 0)}, "
                    f"completion: {self.last_token_usage.get('completion_tokens', 0)}, "
                    f"total: {self.last_token_usage.get('total_tokens', 0)}",
                )

            steps = result.get("intermediate_steps", [])
            _emit("ReAct", f"Pipeline executed {len(steps)} intermediate step(s)")
            extracted = _extract_sql_from_steps(steps)
            if extracted:
                final_sql_query = extracted
                first_line = final_sql_query.strip().split("\n")[0][:160]
                _emit("Text2SQL", f"Extracted final SQL: {first_line}")

            if final_sql_query != "No SQL query was executed by the agent.":
                _emit("Text2SQL", "Re-executing final SQL to materialize a DataFrame")
                try:
                    with self.db._engine.connect() as connection:
                        df = pd.read_sql_query(text(final_sql_query), connection)
                    cols = ", ".join(map(str, df.columns[:6]))
                    more = "…" if len(df.columns) > 6 else ""
                    _emit("Text2SQL", f"DataFrame ready: {len(df)} rows × {len(df.columns)} cols ({cols}{more})")
                except Exception as exc:
                    logging.exception("Failed to execute extracted SQL for DataFrame")
                    agent_response += "\n[Note: Failed to retrieve DataFrame]"
                    _emit("Text2SQL", f"DataFrame materialization failed: {exc!s}")

            self._append_history(user_question, agent_response)
            _emit("EdgeInsightsAgent", "Answer + DataFrame ready — returning to caller")
            return {
                "user_prompt": user_question,
                "sql_query": final_sql_query,
                "dataframe": df,
                "agent_response": agent_response,
                "out_of_scope": False,
                "token_usage": self.last_token_usage,
            }

        except Exception as exc:
            logging.exception("Error during agent execution")
            error_msg = "An error occurred during agent execution."
            self._append_history(user_question, error_msg)
            _emit("EdgeInsightsAgent", f"Agent execution failed: {exc!s}")
            return {
                "user_prompt": user_question,
                "sql_query": "Error during execution.",
                "dataframe": pd.DataFrame(),
                "agent_response": error_msg,
                "out_of_scope": False,
                "token_usage": self.last_token_usage,
            }

    # ------------------------------------------------------------------
    # History management
    # ------------------------------------------------------------------

    def clear_history(self) -> None:
        self.conversation_history = []
        logging.info("Conversation history cleared.")

    def get_history(self) -> List[Tuple[str, str]]:
        return self.conversation_history.copy()

    # ------------------------------------------------------------------
    # Token usage
    # ------------------------------------------------------------------

    def _update_token_usage(self, result: Dict) -> None:
        steps = result.get("intermediate_steps", [])
        usage = _sum_token_usage(steps)
        if usage:
            self.last_token_usage = usage
            logging.info("Token usage: %s", usage)
            return

        # Fallback: check top-level result dict
        for key in ("token_usage", "metadata", "response_metadata"):
            val = result.get(key) if isinstance(result, dict) else None
            if isinstance(val, dict):
                if "token_usage" in val:
                    self.last_token_usage = val["token_usage"]
                    return
                # val itself might be the usage dict
                if "total_tokens" in val:
                    self.last_token_usage = val
                    return


# ------------------------------------------------------------------
# CLI entry point
# ------------------------------------------------------------------

def main() -> None:
    if OLLAMA_MODEL:
        chatbot = PostgresReActChatbot(ollama_model=OLLAMA_MODEL, ollama_base_url=OLLAMA_BASE_URL)
    else:
        chatbot = PostgresReActChatbot(google_api_key=GOOGLE_API_KEY)
    print("\n" + "=" * 60)
    print("PostgreSQL ReAct Agent Chatbot is running!")
    print("Commands: exit/quit | clear | history")
    print("=" * 60)

    while True:
        try:
            user_input = input("\nYour question: ").strip()
            if not user_input:
                continue
            if user_input.lower() in ("exit", "quit"):
                print("Goodbye!")
                break
            if user_input.lower() == "clear":
                chatbot.clear_history()
                print("Conversation history cleared.")
                continue
            if user_input.lower() == "history":
                history = chatbot.get_history()
                if not history:
                    print("No conversation history yet.")
                else:
                    for i, (q, a) in enumerate(history, 1):
                        tail = "..." if len(a) > 200 else ""
                        print(f"\nExchange {i}:\nQ: {q}\nA: {a[:200]}{tail}")
                continue

            print("\nAgent is thinking...")
            response = chatbot.process_query(user_input)
            print("\n" + "=" * 60)
            print(response.get("answer"))
            print("=" * 60)

        except KeyboardInterrupt:
            print("\nSession interrupted. Goodbye!")
            break
        except Exception as exc:
            print(f"Error: {exc}")


if __name__ == "__main__":
    main()
