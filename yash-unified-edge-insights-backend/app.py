import asyncio
import os
import logging
import json
import uuid
from pathlib import Path
from typing import Annotated, Any, Dict, List, Optional
from pydantic import BaseModel, Field
from dotenv import load_dotenv

load_dotenv()

from utils.tracing import setup_tracing, instrument_fastapi_app
setup_tracing()

from contextlib import asynccontextmanager
from fastapi import FastAPI, Header, HTTPException, Request
from fastapi.exceptions import HTTPException as FastAPIHTTPException
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from opentelemetry import trace
from aws_xray_sdk.core import xray_recorder

from main import PostgresReActChatbot
from utils.kafka import create_event_logger
from utils.event_messages import EventMessages
from utils.error_capture import capture_http_error_details, capture_validation_error
from middleware.auth_middleware import KeycloakAuthMiddleware
from middleware.xray_tracing_middleware import XRayTracingMiddleware
from config import get_model_config, initialize_config, cleanup_config
from analytics.chart_intent import wants_chart
from analytics.plot_generator import PlotGenerator, generate_insights

logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(levelname)s - %(message)s")
logger = logging.getLogger(__name__)

SERVICE_NAME = os.getenv("OTEL_SERVICE_NAME", "edgeinsights-backend")
SOURCE_DATA_DIR = Path("source_data")
SOURCE_DATA_DIR.mkdir(exist_ok=True)

_RESPONSE_DOCS = {
    400: {"description": "Invalid request — missing or empty user_input / team_id"},
    500: {"description": "Unexpected server error during query processing"},
}

_OPENAPI_TAGS = [
    {
        "name": "Database",
        "description": "Natural language to SQL endpoints — query the database or retrieve schema metadata.",
    },
    {
        "name": "System",
        "description": "Health and root endpoints.",
    },
]


class QueryRequest(BaseModel):
    user_input: str = Field(..., description="Natural language question to query the database")
    user_metadata: str = Field(
        ...,
        description='JSON string with keys: team_id (required), message_id (optional). Example: {"team_id": "team-abc", "message_id": "msg-123"}',
    )


class QueryResponse(BaseModel):
    success: bool = Field(..., description="True if query processed successfully")
    user_prompt: str = Field(..., description="Original user question")
    source_data_file: str = Field(
        "N/A",
        description="Filename of CSV containing query result rows, saved under the source_data/ directory. N/A when no data was returned.",
    )
    llm_natural_language_response: str = Field(..., description="Agent's natural language answer")
    out_of_scope: bool = Field(False, description="True if question is outside the domain")
    is_metadata: bool = Field(False, description="True if this was a metadata/schema query")
    plot_json: Optional[str] = Field(None, description="Plotly chart JSON string if a visualization was requested")
    insights: Optional[List[str]] = Field(None, description="Auto-generated bullet-point insights from query results")


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("Starting up application...")
    try:
        await initialize_config()
        logger.info("Application initialized successfully.")
    except Exception:
        logger.exception("Failed to initialize application on startup")
        raise

    yield

    logger.info("Shutting down application...")
    try:
        await cleanup_config()
        logger.info("Application shutdown complete.")
    except Exception:
        logger.exception("Error during shutdown")


app = FastAPI(
    title="EdgeInsights API",
    description=(
        "Convert natural language questions into SQL and query a PostgreSQL database using a LangChain ReAct agent. "
        "Query results are returned as CSV files saved under `source_data/`, along with a natural language answer, "
        "optional chart data, and auto-generated insights."
    ),
    version="1.0.0",
    lifespan=lifespan,
    openapi_tags=_OPENAPI_TAGS,
)

instrument_fastapi_app(app)

app.add_middleware(KeycloakAuthMiddleware)
app.add_middleware(XRayTracingMiddleware, service_name=SERVICE_NAME)


@app.exception_handler(FastAPIHTTPException)
async def fastapi_http_exception_handler(request: Request, exc: FastAPIHTTPException):
    capture_http_error_details(exc.status_code, {"message": exc.detail, "status_code": exc.status_code})
    return JSONResponse(status_code=exc.status_code, content={"success": False, "message": exc.detail})


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    capture_validation_error(exc.errors())
    return JSONResponse(
        status_code=422,
        content={"success": False, "message": "Validation error", "details": exc.errors()},
    )


@app.get("/", tags=["System"], summary="Root", description="Returns a welcome message and links to available endpoints.")
async def root():
    return {"message": "EdgeInsights API is running", "endpoints": {"query": "/api/query (POST)", "health": "/health (GET)"}}


@app.get("/health", tags=["System"], summary="Health check", description="Returns 200 with status healthy when the service is up.")
async def health_check():
    return {"status": "healthy"}


# ------------------------------------------------------------------
# Helpers
# ------------------------------------------------------------------

def _attach_message_id(request: Request, message_id: str) -> None:
    """Write message_id into the active OTEL span and X-Ray segment."""
    try:
        span = trace.get_current_span()
        try:
            segment = xray_recorder.current_segment()
        except Exception:
            segment = None
        if segment:
            segment.put_annotation("message_id", message_id)
        if span and span.is_recording():
            span.set_attribute("message_id", message_id)
        request.state.message_id = message_id
        logger.info("Attached message_id=%s to trace", message_id)
    except Exception:
        logger.debug("Failed to attach message_id to trace", exc_info=True)


async def get_llm_config_for_team(team_id: str):
    """Return (llm_params, model_name) for the given team."""
    try:
        async with get_model_config() as config:
            _, _ = await config.get_router_for_team(team_id)
            team_config = await config.get_team_model_config(team_id)
            model = team_config["selected_model"]
            provider = team_config["provider"]
            provider_model = f"{provider}/{model}"
            model_config = team_config["config"]
            logger.info("LLM config for team %s: %s", team_id, provider_model)
            return {"model": provider_model, **model_config}, model
    except Exception:
        logger.exception("Failed to get LLM config for team %s", team_id)
        raise ValueError(f"Failed to get model configuration for team {team_id}")


def _build_chatbot(llm_config: Dict, selected_model: str) -> PostgresReActChatbot:
    return PostgresReActChatbot(
        pg_host=os.getenv("PG_HOST"),
        pg_port=os.getenv("PG_PORT"),
        pg_db=os.getenv("PG_DB"),
        pg_user=os.getenv("PG_USER"),
        pg_password=os.getenv("PG_PASSWORD"),
        llm_config=llm_config,
        selected_model=selected_model,
    )


# ------------------------------------------------------------------
# Endpoints
# ------------------------------------------------------------------

@app.post(
    "/api/metadata",
    tags=["Database"],
    summary="Get database schema metadata",
    description=(
        "Returns a summary of the connected database schema (tables, columns, types) "
        "without invoking the SQL agent or executing any query."
    ),
    responses=_RESPONSE_DOCS,
)
async def get_database_metadata(
    request: QueryRequest,
    authorization: Annotated[Optional[str], Header()] = None,
) -> Dict[str, Any]:
    """Return database schema summary without running the SQL agent."""
    event_logger = create_event_logger()

    user_metadata_dict = json.loads(request.user_metadata) if request.user_metadata else {}
    team_id = user_metadata_dict.get("team_id")
    user_input = request.user_input.strip()

    if not user_input or not team_id:
        event_logger.log_error(EventMessages.ERROR_INVALID_REQUEST, "Empty user_input or team_id", authorization)
        raise HTTPException(status_code=400, detail="user_input and team_id cannot be empty")

    message_id = user_metadata_dict.get("message_id")
    if message_id:
        _attach_message_id(request, str(message_id))

    logger.info("Metadata query for team %s: %s", team_id, user_input)
    event_logger.log_event(EventMessages.TASK_RECEIVED, authorization)

    try:
        llm_config, selected_model = await get_llm_config_for_team(team_id)
        chatbot = await asyncio.to_thread(_build_chatbot, llm_config, selected_model)
        metadata_response = chatbot.get_database_summary()

        event_logger.log_event(EventMessages.SUCCESS_TASK_COMPLETED, authorization)
        logger.info("Metadata query completed for team %s", team_id)

        return QueryResponse(
            success=True,
            user_prompt=user_input,
            source_data_file="N/A - Metadata query",
            llm_natural_language_response=metadata_response,
            out_of_scope=False,
            is_metadata=True,
        ).model_dump()

    except ValueError as exc:
        logger.exception("Configuration error for team %s", team_id)
        event_logger.log_error(EventMessages.ERROR_INVALID_REQUEST, str(exc), authorization)
        raise HTTPException(status_code=400, detail=str(exc))
    except Exception as exc:
        logger.exception("Error processing metadata query for team %s", team_id)
        event_logger.log_error(EventMessages.ERROR_TASK_FAILED, str(exc), authorization)
        raise HTTPException(status_code=500, detail=f"Error processing metadata query: {exc}")


@app.post(
    "/api/query",
    tags=["Database"],
    summary="Query database with natural language",
    description=(
        "Accepts a natural language question and uses a LangChain ReAct agent to generate and execute SQL against "
        "the configured PostgreSQL database. Returns the agent's answer, a CSV file path containing the raw result "
        "rows (saved under `source_data/`), optional Plotly chart JSON, and auto-generated insights."
    ),
    response_model=QueryResponse,
    responses=_RESPONSE_DOCS,
)
async def query_database(
    request: QueryRequest,
    authorization: Annotated[Optional[str], Header()] = None,
) -> Dict[str, Any]:
    """Query the database using the ReAct agent."""
    event_logger = create_event_logger()

    try:
        user_metadata_dict = json.loads(request.user_metadata) if request.user_metadata else {}
    except json.JSONDecodeError:
        raise HTTPException(status_code=400, detail="Invalid JSON in user_metadata")

    team_id = user_metadata_dict.get("team_id", "")
    user_input = request.user_input.strip()

    if not user_input or not team_id.strip():
        event_logger.log_error(EventMessages.ERROR_INVALID_REQUEST, "Empty user_input or team_id", authorization)
        raise HTTPException(status_code=400, detail="user_input and team_id cannot be empty")

    message_id = user_metadata_dict.get("message_id")
    if message_id:
        _attach_message_id(request, str(message_id))

    logger.info("Processing query for team %s: %s", team_id, user_input)
    event_logger.log_event(EventMessages.TASK_RECEIVED, authorization)

    try:
        llm_config, selected_model = await get_llm_config_for_team(team_id)

        event_logger.log_event(EventMessages.TASK_STARTING, authorization)
        event_logger.log_event(EventMessages.QUERY_ANALYSIS_STARTING, authorization)
        event_logger.log_event(EventMessages.AGENT_PROCESSING, authorization)
        event_logger.log_llm_interaction("Preparing natural language query for Agent", authorization)

        chatbot = await asyncio.to_thread(_build_chatbot, llm_config, selected_model)

        event_logger.log_event(EventMessages.SQL_EXECUTION_STARTING, authorization)
        event_logger.log_event(EventMessages.QUERY_ANALYSIS_START, authorization)
        event_logger.log_event(EventMessages.SQL_GENERATION_START, authorization)

        extracted_data = chatbot.process_and_extract_details(user_input, authorization)

        event_logger.log_event(EventMessages.SQL_EXECUTION, authorization)

        df = extracted_data.get("dataframe")
        has_data = df is not None and not df.empty

        plot_json: Optional[str] = None
        insights: Optional[List[str]] = None
        source_data_file = "N/A"

        if has_data:
            insights = generate_insights(df)
            csv_filename = f"source_data_{uuid.uuid4().hex[:8]}.csv"
            df.to_csv(SOURCE_DATA_DIR / csv_filename, index=False)
            source_data_file = csv_filename
            logger.info("Source data saved: %s", csv_filename)

        if has_data and wants_chart(user_input) and not extracted_data.get("out_of_scope") and not extracted_data.get("is_metadata"):
            try:
                generator = PlotGenerator(llm=chatbot.llm)
                plot_json = generator.create_plot(user_input, df)
                logger.info("Chart generated: %s", "yes" if plot_json else "no (fallback returned None)")
            except Exception:
                logger.exception("Chart generation failed — continuing without chart")

        response = QueryResponse(
            success=extracted_data["agent_response"] is not None,
            user_prompt=extracted_data["user_prompt"],
            source_data_file=source_data_file,
            llm_natural_language_response=extracted_data["agent_response"],
            out_of_scope=extracted_data.get("out_of_scope", False),
            is_metadata=extracted_data.get("is_metadata", False),
            plot_json=plot_json,
            insights=insights,
        )

        logger.info("Query processed. CSV: %s", source_data_file)

        if not response.is_metadata:
            event_logger.log_event(EventMessages.SUCCESS_SQL_GENERATED, authorization)
        event_logger.log_event(EventMessages.SUCCESS_TASK_COMPLETED, authorization)

        logger.info("Query completed for team %s", team_id)

        return response.model_dump()

    except ValueError as exc:
        logger.exception("Configuration error for team %s", team_id)
        event_logger.log_error(EventMessages.ERROR_INVALID_REQUEST, str(exc), authorization)
        raise HTTPException(status_code=400, detail=str(exc))
    except Exception as exc:
        logger.exception("Error processing query for team %s", team_id)
        event_logger.log_error(EventMessages.ERROR_QUERY_FAILED, "Unexpected error", authorization)
        raise HTTPException(status_code=500, detail=f"Error processing query: {exc}")


if __name__ == "__main__":
    import uvicorn
    host = os.getenv("APP_HOST", "0.0.0.0")
    uvicorn.run(app, host=host, port=4097)
