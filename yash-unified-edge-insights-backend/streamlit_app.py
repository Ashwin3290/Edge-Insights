import json
import os

import plotly.graph_objects as go
import requests
import streamlit as st
import pandas as pd

BASE_URL = os.getenv("BACKEND_URL", "http://localhost:8000")

st.set_page_config(page_title="IoT EdgeInsights", layout="wide", page_icon="🏭")
st.title("🏭 Industrial IoT — EdgeInsights Assistant")

# --- session state ---
if "messages" not in st.session_state:
    st.session_state.messages = []
if "last_sql" not in st.session_state:
    st.session_state.last_sql = None
if "last_df" not in st.session_state:
    st.session_state.last_df = None
if "last_plot_json" not in st.session_state:
    st.session_state.last_plot_json = None
if "last_insights" not in st.session_state:
    st.session_state.last_insights = None

_SKIP_SQL = {
    None,
    "N/A",
    "N/A - Metadata query (no SQL execution needed)",
    "N/A - Out of scope question",
    "No SQL query was executed by the agent.",
    "Error during execution.",
    "N/A - Hidden by configuration",
}


def _render_plot(plot_json: str) -> None:
    """Parse a Plotly JSON string and render it in Streamlit."""
    try:
        fig_dict = json.loads(plot_json)
        fig = go.Figure(fig_dict)
        st.plotly_chart(fig, use_container_width=True)
    except Exception as exc:
        st.warning(f"Could not render chart: {exc}")


# --- layout ---
chat_col, data_col = st.columns([1, 1], gap="large")

# ── RIGHT: Results panel ──────────────────────────────────────────────────────
with data_col:
    st.subheader("📊 Query Results")

    sql = st.session_state.last_sql
    df = st.session_state.last_df
    plot_json = st.session_state.last_plot_json
    insights = st.session_state.last_insights

    if sql and sql not in _SKIP_SQL:
        with st.expander("🔍 SQL Query", expanded=True):
            st.code(sql, language="sql")

        # insights bullets
        if insights:
            with st.expander("💡 Insights", expanded=True):
                for bullet in insights:
                    st.markdown(f"- {bullet}")

        # chart (if present)
        if plot_json:
            st.markdown("#### 📈 Chart")
            _render_plot(plot_json)

        # raw data table
        if df is not None and not df.empty:
            with st.expander("📋 Raw Data", expanded=not bool(plot_json)):
                st.dataframe(df, use_container_width=True)
        else:
            if not plot_json:
                st.info("No rows returned.")
    else:
        st.info("Ask a question to see SQL, insights, and charts here.")

# ── LEFT: Chat panel ──────────────────────────────────────────────────────────
with chat_col:
    st.subheader("💬 Chat")

    chat_container = st.container(height=520)
    with chat_container:
        for msg in st.session_state.messages:
            with st.chat_message(msg["role"]):
                st.markdown(msg["content"])

    user_input = st.chat_input("Ask anything about the machines, alerts, predictions…")

    if user_input:
        st.session_state.messages.append({"role": "user", "content": user_input})

        with st.spinner("Thinking…"):
            try:
                resp = requests.post(
                    f"{BASE_URL}/query",
                    json={"user_input": user_input},
                    timeout=120,
                )
                result = resp.json()
            except requests.exceptions.ConnectionError:
                result = {
                    "answer": "❌ Cannot reach server. Start with: `uvicorn local_app:app --port 8000`",
                    "sql": None,
                    "out_of_scope": False,
                    "plot_json": None,
                    "insights": None,
                }
            except Exception as e:
                result = {
                    "answer": f"❌ Error: {e}",
                    "sql": None,
                    "out_of_scope": False,
                    "plot_json": None,
                    "insights": None,
                }

        answer = result.get("answer", "No answer returned.")
        sql = result.get("sql")
        plot_json = result.get("plot_json")
        insights = result.get("insights")

        # fetch DataFrame via /run-sql so we avoid DuckDB file-lock conflicts
        df = pd.DataFrame()
        if sql and sql not in _SKIP_SQL:
            try:
                sql_resp = requests.post(
                    f"{BASE_URL}/run-sql",
                    json={"user_input": sql},
                    timeout=30,
                ).json()
                if sql_resp.get("error"):
                    df = pd.DataFrame({"error": [sql_resp["error"]]})
                else:
                    df = pd.DataFrame(sql_resp["rows"], columns=sql_resp["columns"])
            except Exception as e:
                df = pd.DataFrame({"error": [str(e)]})

        st.session_state.last_sql = sql
        st.session_state.last_df = df
        st.session_state.last_plot_json = plot_json
        st.session_state.last_insights = insights
        st.session_state.messages.append({"role": "assistant", "content": answer})

        st.rerun()

# ── Sidebar ───────────────────────────────────────────────────────────────────
with st.sidebar:
    st.header("ℹ️ Info")
    try:
        h = requests.get(f"{BASE_URL}/health", timeout=3).json()
        st.success(f"Server online — `{h.get('db', 'postgresql')}`")
    except Exception:
        st.error("Server offline")

    st.divider()
    st.markdown("**Try asking:**")
    examples = [
        "Show a bar chart of alert counts by machine",
        "Plot the vibration trend over the last 7 days",
        "Which machines have unresolved alerts?",
        "Show the 5 most recent critical alerts",
        "What is the latest health score for machine 6?",
        "What fault type is most common in predictions?",
        "What does the fleet summary report say?",
        "List all users and their roles",
    ]
    for ex in examples:
        st.markdown(f"- {ex}")

    st.divider()
    if st.button("🗑️ Clear chat"):
        st.session_state.messages = []
        st.session_state.last_sql = None
        st.session_state.last_df = None
        st.session_state.last_plot_json = None
        st.session_state.last_insights = None
        try:
            requests.delete(f"{BASE_URL}/history", timeout=3)
        except Exception:
            pass
        st.rerun()
