# demo-shim

Local FastAPI bridge between the stripped `yash-unified-user-app` UI and `yash-unified-edge-insights-backend`. Not for production.

## Run

```cmd
pip install -r requirements.txt
run.cmd
```

Then in the UI set `REACT_APP_BACKEND_URL=http://localhost:4000`.

## Endpoints

- `GET  /messagesuser_agents` — hardcoded Edge Insights Agent card.
- `GET  /master-data/industries` — single industry / dept / function filter data.
- `POST /messages/chat/{user_id}` — forwards FormData query to backend `/api/query`, wraps response with markdown answer + Plotly HTML attachment.
- `GET  /files/{name}` — serves generated standalone Plotly HTML.
- `*`  — catch-all returning `{success: true}` so the UI doesn't error on stray calls.

Backend URL is `BACKEND_URL` env var, defaults to `http://localhost:4097`.
