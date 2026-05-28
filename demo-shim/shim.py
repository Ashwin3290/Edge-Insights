"""Demo shim: bridges the stripped UI to the edge-insights-backend.

Adds a synthetic Kafka-style event stream over SSE (`/events/{unique_id}`)
so the chat UI can show step-by-step progress while the backend runs.
"""
from __future__ import annotations

import asyncio
import json
import os
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

import httpx
from fastapi import FastAPI, Form, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse, StreamingResponse

from plotly_html import plot_json_to_html


BACKEND_URL = os.getenv("BACKEND_URL", "http://0.0.0.0:4097")
PUBLIC_URL = os.getenv("PUBLIC_URL", "http://localhost:4000")
FILES_DIR = Path(__file__).parent / "demo_files"
FILES_DIR.mkdir(exist_ok=True)


app = FastAPI(title="demo-shim")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


EDGE_INSIGHTS_AGENT_ID = "edge-insights-agent-001"


# ---------------------------------------------------------------------------
# Event bus — per-request SSE channel for synthetic "Kafka-style" steps.
# ---------------------------------------------------------------------------
_event_queues: Dict[str, asyncio.Queue] = {}
_event_done: Dict[str, bool] = {}


def _queue_for(uid: str) -> asyncio.Queue:
    q = _event_queues.get(uid)
    if q is None:
        q = asyncio.Queue()
        _event_queues[uid] = q
    return q


async def _emit(uid: str, server_name: str, message: str, status: str = "in_progress") -> None:
    payload = {
        "unique_id": uid,
        "server_name": server_name,
        "message": message,
        "reasoning": message,
        "status": status,
        "timestamp": now_iso(),
    }
    await _queue_for(uid).put(payload)


async def _close_stream(uid: str) -> None:
    _event_done[uid] = True
    # Put a sentinel so the SSE generator wakes up and exits.
    await _queue_for(uid).put(None)


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------
def edge_insights_agent_card() -> Dict[str, Any]:
    return {
        "agent_id": EDGE_INSIGHTS_AGENT_ID,
        "agent_name": "Edge Insights Agent",
        "agent_description": (
            "Industrial IoT edge monitoring agent that queries machine sensor data, "
            "alerts, and ML predictions using natural language"
        ),
        "tagline": "Industrial IoT machine monitoring via natural language",
        "agent_logo": "Bot",
        "is_assigned": True,
        "is_enabled": True,
        "is_locked": False,
        "is_premium_agent": False,
        "is_mcp": False,
        "is_favorite": False,
        "agentScope": "chat",
        "industries": [{"industry_name": "Manufacturing"}],
        "departments": [{"department_name": "Operations"}],
        "functions": [{"function_name": "IoT Analytics"}],
        "agent_constraints": {
            "max_file_size": "1MB",
            "supported_file_types": [],
            "max_files": 0,
            "prompt_template": [
                "Which machines have the highest vibration levels in the last 24 hours?",
                "Show me all critical alerts that are still unresolved this week.",
            ],
            "prompt_template_variable_name": ["machine_id", "metric", "time_period"],
        },
        "skills": [
            {
                "id": "edge-insights-query",
                "name": "Edge Insights Query",
                "description": (
                    "Query industrial IoT machine monitoring data using natural language."
                ),
                "tags": ["Edge Insights", "IoT", "Machine Monitoring", "TimescaleDB"],
                "examples": [
                    "Which machines had anomaly scores above 0.8 in the last hour?",
                    "Show me the average temperature per machine over the past 7 days",
                    "List all unresolved critical alerts",
                    "What is the failure risk and remaining useful life for machine 6?",
                    "How many machines are currently in warning or critical status?",
                ],
            }
        ],
        "customAgentMetaData": "EDGE_INSIGHTS_AGENT",
        "agentType": "SYNCHRONOUS_AGENT",
        "agentHostname": "edge-insights-a2a-server",
        "agentBackendHostname": "edge-insights-backend",
        "agentUniqueId": "e6d8a7c2-f1b9-4433-aa2d-987654321012",
    }


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _public_base(request: Request) -> str:
    proto = request.headers.get("x-forwarded-proto") or request.url.scheme
    host = (
        request.headers.get("x-forwarded-host")
        or request.headers.get("host")
        or (f"{request.url.hostname}:{request.url.port}" if request.url.port else request.url.hostname)
    )
    return f"{proto}://{host}"


def build_markdown(answer: str, insights: Optional[List[str]]) -> str:
    parts = [answer.strip() if answer else ""]
    if insights:
        parts.append("\n\n**Insights**")
        for item in insights:
            parts.append(f"- {item}")
    return "\n".join(p for p in parts if p)


def save_plotly_html(plot_json: Any, base_url: str) -> Dict[str, Any]:
    file_id = uuid.uuid4().hex
    filename = f"chart_{file_id}.html"
    html = plot_json_to_html(plot_json)
    out_path = FILES_DIR / filename
    out_path.write_text(html, encoding="utf-8")
    return {
        "id": file_id,
        "attachment_id": file_id,
        "file_name": filename,
        "file_url": f"{base_url}/files/{filename}",
        "size": out_path.stat().st_size,
        "type": "text/html",
    }


# ---------------------------------------------------------------------------
# Endpoints
# ---------------------------------------------------------------------------
@app.get("/messagesuser_agents")
def list_agents() -> Dict[str, Any]:
    return {"success": True, "data": [edge_insights_agent_card()]}


@app.get("/master-data/industries")
def master_filters() -> Dict[str, Any]:
    return {
        "success": True,
        "data": {
            "industries": [{"industry_name": "Manufacturing"}],
            "departments": [{"department_name": "Operations"}],
            "functions": [{"function_name": "IoT Analytics"}],
        },
    }


@app.get("/sessions/session/{session_id}")
def get_session(session_id: str) -> Dict[str, Any]:
    return {"success": True, "data": {"session_id": session_id, "messages": []}}


@app.get("/sessions/list/{user_id}")
def list_sessions(user_id: str) -> Dict[str, Any]:
    return {"success": True, "data": []}


@app.get("/sessions")
def list_sessions_v2(team_id: Optional[str] = None) -> Dict[str, Any]:
    return {
        "success": True,
        "data": [
            {
                "session_id": "demo-session-stub",
                "team_id": team_id or "demo-team",
                "title": "Edge Insights Demo",
                "is_pending": False,
                "created_at": now_iso(),
                "updated_at": now_iso(),
            }
        ],
        "next_cursor": None,
        "has_more": False,
    }


@app.post("/users/terms")
def terms(payload: Dict[str, Any]) -> Dict[str, Any]:
    return {"success": True, "data": {"accepted": True}}


@app.get("/users/{user_id}/tokens")
def tokens(user_id: str) -> Dict[str, Any]:
    return {"success": True, "data": {"used": 8.25, "limit": 50.0}}


@app.get("/files/{filename}")
def serve_file(filename: str):
    path = FILES_DIR / filename
    if not path.exists():
        raise HTTPException(status_code=404, detail="not found")
    return FileResponse(path, media_type="text/html")


@app.get("/events/{unique_id}")
async def events(unique_id: str, request: Request):
    """SSE channel — UI subscribes here for live thinking-process events."""
    async def gen():
        q = _queue_for(unique_id)
        # If already finished, drain any remaining events then end immediately.
        while True:
            if await request.is_disconnected():
                break
            try:
                evt = await asyncio.wait_for(q.get(), timeout=30.0)
            except asyncio.TimeoutError:
                if _event_done.get(unique_id):
                    break
                yield ": keepalive\n\n"
                continue
            if evt is None:
                break
            yield f"data: {json.dumps(evt)}\n\n"
        _event_queues.pop(unique_id, None)
        _event_done.pop(unique_id, None)

    return StreamingResponse(gen(), media_type="text/event-stream")


@app.post("/messages/chat/{user_id}")
async def chat(
    user_id: str,
    request: Request,
    query: str = Form(...),
    team_id: str = Form("demo-team"),
    session_id: Optional[str] = Form(None),
    agent_id: Optional[str] = Form(None),
    is_general_agent: Optional[str] = Form(None),
    file_metadata: Optional[str] = Form(None),
) -> Dict[str, Any]:
    sid = session_id or uuid.uuid4().hex
    unique_id = request.query_params.get("unique_id") or uuid.uuid4().hex

    user_msg = {
        "id": unique_id,
        "sender": "user",
        "content": query,
        "attachments": [],
        "suggested_agents": [],
        "follow_up_questions": [],
        "reasonings": [],
        "timestamp": now_iso(),
    }

    backend_payload = {
        "user_input": query,
        "user_metadata": json.dumps({"team_id": team_id, "message_id": unique_id}),
    }

    answer = ""
    insights: Optional[List[str]] = None
    plot_json = None
    error_detail: Optional[str] = None

    steps: List[Dict[str, str]] = []

    # Proxy backend SSE -> shim SSE so the UI sees real progress events.
    proxy_client = httpx.AsyncClient(timeout=None)
    proxy_task: Optional[asyncio.Task] = None

    async def _proxy_backend_events() -> None:
        try:
            async with proxy_client.stream(
                "GET", f"{BACKEND_URL}/events/{unique_id}", timeout=None
            ) as r:
                async for line in r.aiter_lines():
                    if not line or line.startswith(":"):
                        continue
                    if line.startswith("data: "):
                        try:
                            evt = json.loads(line[6:])
                        except Exception:
                            continue
                        steps.append({
                            "server_name": evt.get("server_name", "Backend"),
                            "reasoning": evt.get("message") or evt.get("reasoning") or "",
                            "timestamp": evt.get("timestamp", now_iso()),
                        })
                        await _queue_for(unique_id).put(evt)
        except Exception as exc:
            # Backend SSE not available — degrade silently.
            await _emit(unique_id, "Shim", f"event proxy ended: {exc!s}")

    try:
        # Start proxy first so events that fire early are captured.
        proxy_task = asyncio.create_task(_proxy_backend_events())
        # Give the proxy a tick to connect.
        await asyncio.sleep(0.05)
        await _emit(unique_id, "Shim", "Forwarding request to Edge Insights backend...")

        try:
            async with httpx.AsyncClient(timeout=300.0) as client:
                resp = await client.post(f"{BACKEND_URL}/api/query", json=backend_payload)
                if resp.status_code != 200:
                    error_detail = f"backend {resp.status_code}: {resp.text[:300]}"
                else:
                    data = resp.json()
                    answer = data.get("llm_natural_language_response") or ""
                    insights = data.get("insights")
                    plot_json = data.get("plot_json")
        except Exception as exc:
            error_detail = f"backend unreachable: {exc!s}"

        if error_detail:
            await _emit(unique_id, "Shim", f"Task failed: {error_detail}", status="error")
            steps.append({"server_name": "Shim", "reasoning": f"Task failed: {error_detail}", "timestamp": now_iso()})

        # Let any in-flight backend events drain before closing the stream.
        await asyncio.sleep(0.2)
    finally:
        if proxy_task is not None:
            proxy_task.cancel()
            try:
                await proxy_task
            except Exception:
                pass
        try:
            await proxy_client.aclose()
        except Exception:
            pass
        await _close_stream(unique_id)

    if error_detail:
        bot_text = (
            f"_Edge Insights backend is unreachable for this demo._\n\n"
            f"Backend response: `{error_detail}`"
        )
        attachments: List[Dict[str, Any]] = []
    else:
        bot_text = build_markdown(answer, insights) or "_No data returned._"
        attachments = []
        if plot_json:
            try:
                attachments.append(save_plotly_html(plot_json, _public_base(request)))
            except Exception as exc:
                bot_text += f"\n\n_(Chart render failed: {exc!s})_"

    bot_msg = {
        "id": uuid.uuid4().hex,
        "sender": "bot",
        "content": bot_text,
        "attachments": attachments,
        "suggested_agents": [],
        "follow_up_questions": [],
        "reasonings": steps,  # so the collapsed history sticks after the message lands
        "timestamp": now_iso(),
        "vote": None,
    }

    return {
        "success": True,
        "status": "Done",
        "data": {
            "session_id": sid,
            "team_id": team_id,
            "messages": [user_msg, bot_msg],
        },
        "message": "ok",
    }


@app.post("/messages/session/title")
async def title(payload: Dict[str, Any]) -> Dict[str, Any]:
    return {"success": True, "data": {"title": "Edge Insights Demo"}}


@app.post("/generate-s3-presigned-urls")
async def presigned_urls(payload: Dict[str, Any], request: Request) -> Dict[str, Any]:
    documents = payload.get("documents") or []
    base = _public_base(request)
    out = []
    for doc in documents:
        key = doc.get("key") or doc.get("name") or ""
        url = key if key.startswith(("http://", "https://")) else f"{base}/files/{key}"
        out.append({"key": key, "url": url, "fields": {}})
    return {"success": True, "data": {"documents": out}}


@app.api_route("/{full_path:path}", methods=["GET", "POST", "PUT", "PATCH", "DELETE"])
async def catchall(full_path: str, request: Request):
    return JSONResponse({"success": True, "data": [], "_unhandled": full_path})


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="0.0.0.0", port=4000)
