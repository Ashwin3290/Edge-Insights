# local_app.py — local testing against PostgreSQL/TimescaleDB.
# Production app.py (Keycloak, Kafka, config DB) is unchanged — use that for deployment.
#
# Run: uvicorn local_app:app --reload --port 4097
#
# Response contract mirrors app.py so downstream consumers (the demo shim, the
# Streamlit UI) don't need a branch per environment.

import asyncio
import json
import logging
import os
import queue
import threading
import time
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Dict, List, Optional

from dotenv import load_dotenv
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from sqlalchemy import text as sa_text

from analytics.chart_intent import wants_chart
from analytics.plot_generator import PlotGenerator, generate_insights
from main import PostgresReActChatbot

logger = logging.getLogger(__name__)
load_dotenv()

PG_HOST = os.getenv("PG_HOST", "127.0.0.1")
PG_PORT = os.getenv("PG_PORT", "5432")
PG_DB = os.getenv("PG_DB", "iotdb")
PG_USER = os.getenv("PG_USER", "devuser")
PG_PASSWORD = os.getenv("PG_PASSWORD", "changeme123")
GOOGLE_API_KEY = os.getenv("GOOGLE_API_KEY")

SOURCE_DATA_DIR = Path(__file__).parent / "source_data"
SOURCE_DATA_DIR.mkdir(exist_ok=True)

chatbot = PostgresReActChatbot(
    pg_host=PG_HOST,
    pg_port=PG_PORT,
    pg_db=PG_DB,
    pg_user=PG_USER,
    pg_password=PG_PASSWORD,
    google_api_key=GOOGLE_API_KEY,
)

app = FastAPI(title="EdgeInsights Local Test API")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ---------------------------------------------------------------------------
# Event broker — per-message in-memory queue. Anyone with the message_id can
# subscribe to the live progress stream via GET /events/{message_id}.
#
# Thread-safe (queue.Queue) so the chatbot, which runs synchronously in a
# worker thread, can drop events without needing the asyncio loop.
# ---------------------------------------------------------------------------
_EVENT_QUEUES: Dict[str, "queue.Queue"] = {}
_EVENT_DONE: Dict[str, bool] = {}
_EVENT_LOCK = threading.Lock()


def _ensure_queue(message_id: str) -> "queue.Queue":
    with _EVENT_LOCK:
        q = _EVENT_QUEUES.get(message_id)
        if q is None:
            q = queue.Queue()
            _EVENT_QUEUES[message_id] = q
        return q


def emit_event(message_id: str, server_name: str, message: str, status: str = "in_progress") -> None:
    payload = {
        "message_id": message_id,
        "server_name": server_name,
        "message": message,
        "reasoning": message,
        "status": status,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }
    _ensure_queue(message_id).put(payload)


def _close_stream(message_id: str) -> None:
    with _EVENT_LOCK:
        _EVENT_DONE[message_id] = True
    _ensure_queue(message_id).put(None)  # sentinel


def _drop_stream(message_id: str) -> None:
    with _EVENT_LOCK:
        _EVENT_QUEUES.pop(message_id, None)
        _EVENT_DONE.pop(message_id, None)


# ---------------------------------------------------------------------------
# Schemas
# ---------------------------------------------------------------------------
class QueryRequest(BaseModel):
    user_input: str
    user_metadata: Optional[str] = None  # accepted for parity with app.py


class QueryResponse(BaseModel):
    success: bool
    user_prompt: str
    source_data_file: str
    llm_natural_language_response: Optional[str]
    out_of_scope: bool = False
    is_metadata: bool = False
    plot_json: Optional[str] = None
    insights: Optional[List[str]] = None
    sql: Optional[str] = None
    message_id: Optional[str] = None


# ---------------------------------------------------------------------------
# Health
# ---------------------------------------------------------------------------
@app.get("/health")
def health():
    return {"status": "ok", "db": f"postgresql://{PG_HOST}:{PG_PORT}/{PG_DB}"}


# ---------------------------------------------------------------------------
# Core processing — runs in a worker thread so we can stream events live.
# ---------------------------------------------------------------------------
def _process(user_input: str, message_id: str) -> QueryResponse:
    def emit(server: str, msg: str, status: str = "in_progress") -> None:
        emit_event(message_id, server, msg, status=status)

    emit("Kafka", f"Task received: \"{user_input[:160]}\"")
    emit("Kafka", "Routing task to EdgeInsightsAgent")

    result = chatbot.process_and_extract_details(user_input, emitter=emit)
    df = result.get("dataframe")
    has_data = df is not None and not df.empty
    emit(
        "Pipeline",
        f"Pipeline returned: out_of_scope={result.get('out_of_scope')}, "
        f"is_metadata={result.get('is_metadata')}, rows={(len(df) if has_data else 0)}",
    )

    plot_json = None
    insights: Optional[List[str]] = None
    source_data_file = "N/A"

    if has_data:
        emit("Insights", f"Analyzing DataFrame ({len(df)} rows × {len(df.columns)} cols)")
        insights = generate_insights(df)
        if insights:
            for i, ins in enumerate(insights, 1):
                emit("Insights", f"Insight {i}: {ins[:160]}")
        emit("Persistence", "Persisting result set to CSV...")
        csv_filename = f"source_data_{uuid.uuid4().hex[:8]}.csv"
        df.to_csv(SOURCE_DATA_DIR / csv_filename, index=False)
        source_data_file = csv_filename
        emit("Persistence", f"CSV saved: {csv_filename}")

    if (
        has_data
        and wants_chart(user_input)
        and not result.get("out_of_scope")
        and not result.get("is_metadata")
    ):
        try:
            emit("ChartIntent", "Detected chart intent in prompt — invoking PlotGenerator")
            emit("ChartGen", "Asking LLM to write Plotly code for this DataFrame...")
            plot_json = PlotGenerator(llm=chatbot.llm).create_plot(user_input, df)
            if plot_json:
                try:
                    fig_dict = json.loads(plot_json) if isinstance(plot_json, str) else plot_json
                    n_traces = len(fig_dict.get("data") or [])
                    trace_types = ", ".join(
                        sorted({(t.get("type") or "trace") for t in (fig_dict.get("data") or [])})
                    ) or "trace"
                    emit("ChartGen", f"Plotly figure built: {n_traces} trace(s) [{trace_types}]")
                except Exception:
                    emit("ChartGen", "Plotly figure built")
            else:
                emit("ChartGen", "LLM returned no valid chart — skipping")
        except Exception as exc:
            logger.exception("Chart generation failed")
            emit("ChartGen", f"Chart generation failed: {exc!s}")
    elif has_data:
        emit("ChartIntent", "No chart intent detected — skipping visualization")

    emit("Kafka", "Task completed", status="done")

    return QueryResponse(
        success=result["agent_response"] is not None,
        user_prompt=result["user_prompt"],
        source_data_file=source_data_file,
        llm_natural_language_response=result["agent_response"],
        out_of_scope=result.get("out_of_scope", False),
        is_metadata=result.get("is_metadata", False),
        plot_json=plot_json,
        insights=insights,
        sql=result.get("sql_query"),
        message_id=message_id,
    )


def _extract_message_id(user_metadata: Optional[str]) -> str:
    if not user_metadata:
        return uuid.uuid4().hex
    try:
        return json.loads(user_metadata).get("message_id") or uuid.uuid4().hex
    except Exception:
        return uuid.uuid4().hex


# ---------------------------------------------------------------------------
# REST: prod-shaped /api/query
# ---------------------------------------------------------------------------
@app.post("/api/query", response_model=QueryResponse)
async def api_query(req: QueryRequest):
    message_id = _extract_message_id(req.user_metadata)
    loop = asyncio.get_event_loop()
    try:
        return await loop.run_in_executor(None, _process, req.user_input, message_id)
    finally:
        _close_stream(message_id)


# Legacy /query for the Streamlit UI.
@app.post("/query")
async def legacy_query(req: QueryRequest):
    message_id = _extract_message_id(req.user_metadata)
    loop = asyncio.get_event_loop()
    try:
        resp = await loop.run_in_executor(None, _process, req.user_input, message_id)
    finally:
        _close_stream(message_id)
    return {
        "question": resp.user_prompt,
        "sql": resp.sql,
        "answer": resp.llm_natural_language_response,
        "out_of_scope": resp.out_of_scope,
        "is_metadata": resp.is_metadata,
        "plot_json": resp.plot_json,
        "insights": resp.insights,
    }


# ---------------------------------------------------------------------------
# SSE: live progress for a given message_id.
# ---------------------------------------------------------------------------
@app.get("/events/{message_id}")
async def events(message_id: str, request: Request):
    q = _ensure_queue(message_id)

    async def gen():
        try:
            while True:
                if await request.is_disconnected():
                    break
                try:
                    evt = await asyncio.get_event_loop().run_in_executor(
                        None, q.get, True, 30.0
                    )
                except Exception:
                    # queue.Empty after timeout — check if done, otherwise keepalive
                    if _EVENT_DONE.get(message_id):
                        break
                    yield ": keepalive\n\n"
                    continue
                if evt is None:
                    break
                yield f"data: {json.dumps(evt)}\n\n"
        finally:
            _drop_stream(message_id)

    return StreamingResponse(gen(), media_type="text/event-stream")


# ---------------------------------------------------------------------------
# Misc helpers retained from the original local_app
# ---------------------------------------------------------------------------
@app.post("/run-sql")
def run_sql(req: QueryRequest):
    try:
        with chatbot.db._engine.connect() as conn:
            result = conn.execute(sa_text(req.user_input))
            rows = result.fetchall()
            columns = list(result.keys())
        return {"columns": columns, "rows": [list(r) for r in rows]}
    except Exception as e:
        return {"error": str(e), "columns": [], "rows": []}


@app.delete("/history")
def clear_history():
    chatbot.clear_history()
    return {"status": "cleared"}
