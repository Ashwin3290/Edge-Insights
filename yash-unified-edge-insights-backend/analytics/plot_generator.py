"""
analytics/plot_generator.py

Generates Plotly visualizations from a natural language question + pandas DataFrame.
Strategy:
  1. LLM writes plotly-express code (up to max_retries attempts)
  2. On failure → deterministic rule-based fallback
Returns a JSON string (fig.to_dict()) or None.
"""

from __future__ import annotations

import json
import logging
import re
from typing import Any, Dict, List, Optional, Tuple

import numpy as np
import pandas as pd
import plotly.express as px
import plotly.graph_objects as go

logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# Insights (zero-cost, no LLM)
# ---------------------------------------------------------------------------

def generate_insights(df: pd.DataFrame) -> List[str]:
    """Return up to 4 plain-English bullet strings derived purely from the DataFrame."""
    if df is None or df.empty:
        return []

    insights: List[str] = []
    insights.append(f"Query returned {len(df):,} records across {len(df.columns)} columns")

    num_cols = df.select_dtypes(include="number").columns.tolist()
    for col in num_cols[:2]:
        series = df[col].dropna()
        if len(series) == 0:
            continue
        insights.append(
            f"{col}: avg={series.mean():.2f}, min={series.min():.2f}, max={series.max():.2f}"
        )

    cat_cols = df.select_dtypes(include="object").columns.tolist()
    for col in cat_cols[:1]:
        vc = df[col].value_counts()
        if len(vc) == 0:
            continue
        top_val = vc.index[0]
        top_pct = vc.iloc[0] / len(df) * 100
        insights.append(f"Most common {col}: '{top_val}' ({top_pct:.1f}%)")

    return insights[:4]


# ---------------------------------------------------------------------------
# PlotGenerator
# ---------------------------------------------------------------------------

_SAFE_BUILTINS: Dict[str, Any] = {"__builtins__": {}}
_IMPORTS: Dict[str, Any] = {"pd": pd, "np": np, "px": px, "go": go}

_PROMPT_TEMPLATE = """Generate ONLY executable Python code (no markdown, no imports, no comments) that creates a Plotly figure for this request.

DataFrame info:
- Shape: {shape}
- Columns: {columns}
- Dtypes: {dtypes}
- Sample (first 3 rows): {sample}
- Numeric columns: {num_cols}
- Categorical columns: {cat_cols}

User request: {question}

HARD RULES:
- Variable 'df' is pre-loaded. Available: px, pd, np, go.
- Final line MUST assign to: fig = px.<chart>(...) or fig = go.Figure(...)
- NEVER use matplotlib, plt, or any import statement.
- ALWAYS call .reset_index() after .value_counts() or .groupby().agg().
- ALWAYS pass DataFrames (not Series) to px functions.
- For pie charts: only when <=10 unique categories.
- For datetime columns: convert with pd.to_datetime(..., errors='coerce') then use .dt.strftime('%Y-%m').

CORRECT PATTERNS:
  # bar/count
  counts = df['{first_cat}'].value_counts().reset_index()
  counts.columns = ['{first_cat}', 'count']
  fig = px.bar(counts, x='{first_cat}', y='count', title='...')

  # histogram
  fig = px.histogram(df, x='{first_num}', title='...')

  # scatter (two numerics)
  fig = px.scatter(df, x='{first_num}', y='{second_num}', title='...')

  # line over time
  df_t = df.copy()
  df_t['period'] = pd.to_datetime(df_t['{first_date}'], errors='coerce').dt.strftime('%Y-%m')
  grp = df_t.dropna(subset=['period']).groupby('period').size().reset_index(name='count')
  grp = grp.sort_values('period')
  fig = px.line(grp, x='period', y='count', title='...')

Return ONLY the Python code:"""


class PlotGenerator:
    def __init__(self, llm):
        self.llm = llm

    # ------------------------------------------------------------------
    # Public entry point
    # ------------------------------------------------------------------

    def create_plot(self, question: str, df: pd.DataFrame, max_retries: int = 2) -> Optional[str]:
        if df is None or df.empty:
            logger.info("PlotGenerator: DataFrame is empty, skipping")
            return None

        df = self._prep_df(df)
        col_info = self._col_info(df)

        last_error: str = ""
        for attempt in range(max_retries):
            fig, err = self._llm_attempt(question, df, col_info, attempt, last_error)
            if fig is not None:
                logger.info("PlotGenerator: LLM succeeded on attempt %d", attempt + 1)
                return self._to_json(fig)
            last_error = err or ""
            logger.info("PlotGenerator: attempt %d failed — %s", attempt + 1, last_error)

        logger.info("PlotGenerator: falling back to rule-based chart")
        fig = self._rule_based_fallback(question, df, col_info)
        return self._to_json(fig) if fig is not None else None

    # ------------------------------------------------------------------
    # LLM path
    # ------------------------------------------------------------------

    def _llm_attempt(
        self,
        question: str,
        df: pd.DataFrame,
        col_info: Dict,
        attempt: int,
        last_error: str,
    ) -> Tuple[Optional[go.Figure], str]:
        try:
            prompt = self._build_prompt(question, df, col_info, attempt, last_error)
            response = self.llm.invoke(prompt)
            code = self._clean_code(response.content if hasattr(response, "content") else str(response))
            logger.debug("PlotGenerator generated code:\n%s", code)
            return self._execute_code(code, df)
        except Exception as exc:
            return None, str(exc)

    def _build_prompt(
        self,
        question: str,
        df: pd.DataFrame,
        col_info: Dict,
        attempt: int,
        last_error: str,
    ) -> str:
        sample = df.head(3).to_dict(orient="records")
        # make sample JSON-safe
        safe_sample = []
        for row in sample:
            safe_sample.append({k: self._safe_val(v) for k, v in row.items()})

        prompt = _PROMPT_TEMPLATE.format(
            shape=df.shape,
            columns=col_info["columns"],
            dtypes={c: str(t) for c, t in df.dtypes.items()},
            sample=safe_sample,
            num_cols=col_info["num_cols"],
            cat_cols=col_info["cat_cols"],
            question=question,
            first_cat=col_info["cat_cols"][0] if col_info["cat_cols"] else "category",
            first_num=col_info["num_cols"][0] if col_info["num_cols"] else "value",
            second_num=col_info["num_cols"][1] if len(col_info["num_cols"]) > 1 else "value2",
            first_date=col_info["date_cols"][0] if col_info["date_cols"] else "date",
        )

        if attempt > 0 and last_error:
            prompt += f"\n\nPREVIOUS ATTEMPT FAILED WITH: {last_error}\nFix that exact error. Do not repeat the same mistake."

        return prompt

    @staticmethod
    def _clean_code(raw: str) -> str:
        if "```python" in raw:
            raw = raw.split("```python")[1].split("```")[0]
        elif "```" in raw:
            raw = raw.split("```")[1].split("```")[0]
        lines = []
        for line in raw.splitlines():
            stripped = line.strip()
            if stripped.startswith("import ") or stripped.startswith("from "):
                continue
            lines.append(line)
        return "\n".join(lines).strip()

    def _execute_code(self, code: str, df: pd.DataFrame) -> Tuple[Optional[go.Figure], str]:
        if not code:
            return None, "empty code"
        if "fig" not in code:
            return None, "code does not create 'fig'"
        if any(bad in code for bad in ["matplotlib", "plt.", "import "]):
            return None, "forbidden library or import"

        local: Dict[str, Any] = {"df": df.copy(), **_IMPORTS}
        try:
            exec(code, {**_SAFE_BUILTINS, **_IMPORTS}, local)  # noqa: S102
        except Exception as exc:
            return None, f"exec error: {exc}"

        fig = local.get("fig")
        if fig is None:
            return None, "no 'fig' variable after exec"
        if not hasattr(fig, "to_dict"):
            return None, "fig is not a Plotly figure"
        return fig, ""

    # ------------------------------------------------------------------
    # Rule-based fallback
    # ------------------------------------------------------------------

    def _rule_based_fallback(self, question: str, df: pd.DataFrame, col_info: Dict) -> Optional[go.Figure]:
        q = question.lower()
        num_cols: List[str] = col_info["num_cols"]
        cat_cols: List[str] = col_info["cat_cols"]
        date_cols: List[str] = col_info["date_cols"]

        try:
            if any(kw in q for kw in ("trend", "over time", "month", "daily", "weekly", "time series")) and date_cols:
                return self._make_line(df, date_cols[0], num_cols[0] if num_cols else None)

            if any(kw in q for kw in ("histogram", "distribution", "frequency")) and num_cols:
                return px.histogram(df, x=num_cols[0], title=f"Distribution of {num_cols[0]}")

            if any(kw in q for kw in ("scatter", "correlation", "vs")) and len(num_cols) >= 2:
                return px.scatter(df, x=num_cols[0], y=num_cols[1], title=f"{num_cols[1]} vs {num_cols[0]}")

            if any(kw in q for kw in ("pie", "donut", "share", "proportion")) and cat_cols:
                col = cat_cols[0]
                if df[col].nunique() <= 10:
                    return self._make_pie(df, col)

            if cat_cols:
                col = cat_cols[0]
                if num_cols:
                    meaningful = [c for c in num_cols if not any(s in c.lower() for s in ("id", "key", "index", "code"))]
                    if meaningful:
                        return self._make_agg_bar(df, col, meaningful[0])
                return self._make_count_bar(df, col)

            if num_cols:
                return px.histogram(df, x=num_cols[0], title=f"Distribution of {num_cols[0]}")

        except Exception as exc:
            logger.error("Rule-based fallback error: %s", exc)

        return None

    # ------------------------------------------------------------------
    # Chart builders
    # ------------------------------------------------------------------

    @staticmethod
    def _make_count_bar(df: pd.DataFrame, col: str) -> go.Figure:
        counts = df[col].value_counts().head(20).reset_index()
        counts.columns = [col, "count"]
        return px.bar(counts, x=col, y="count", title=f"Count by {col}")

    @staticmethod
    def _make_agg_bar(df: pd.DataFrame, cat_col: str, num_col: str) -> go.Figure:
        grp = df.groupby(cat_col)[num_col].mean().reset_index()
        grp.columns = [cat_col, f"avg_{num_col}"]
        grp = grp.nlargest(20, f"avg_{num_col}")
        return px.bar(grp, x=cat_col, y=f"avg_{num_col}", title=f"Avg {num_col} by {cat_col}")

    @staticmethod
    def _make_pie(df: pd.DataFrame, col: str) -> go.Figure:
        counts = df[col].value_counts().reset_index()
        counts.columns = [col, "count"]
        return px.pie(counts, names=col, values="count", title=f"Distribution of {col}")

    @staticmethod
    def _make_line(df: pd.DataFrame, date_col: str, num_col: Optional[str]) -> go.Figure:
        df_t = df.copy()
        df_t[date_col] = pd.to_datetime(df_t[date_col], errors="coerce")
        df_t = df_t.dropna(subset=[date_col])
        df_t["period"] = df_t[date_col].dt.strftime("%Y-%m")
        if num_col:
            grp = df_t.groupby("period")[num_col].mean().reset_index()
            grp.columns = ["period", num_col]
            return px.line(grp.sort_values("period"), x="period", y=num_col, title=f"{num_col} over time")
        grp = df_t.groupby("period").size().reset_index(name="count")
        return px.line(grp.sort_values("period"), x="period", y="count", title="Count over time")

    # ------------------------------------------------------------------
    # Helpers
    # ------------------------------------------------------------------

    @staticmethod
    def _prep_df(df: pd.DataFrame) -> pd.DataFrame:
        df = df.dropna(how="all").dropna(axis=1, how="all").copy()
        for col in df.select_dtypes(include="category").columns:
            df[col] = df[col].astype(object)
        for col in df.select_dtypes(include="object").columns:
            df[col] = df[col].fillna("N/A")
        return df

    @staticmethod
    def _col_info(df: pd.DataFrame) -> Dict:
        num_cols = df.select_dtypes(include="number").columns.tolist()
        cat_cols = df.select_dtypes(include="object").columns.tolist()
        date_cols = [
            c for c in df.columns
            if any(kw in c.lower() for kw in ("date", "time", "timestamp", "created", "updated", "at"))
        ]
        return {
            "columns": list(df.columns),
            "num_cols": num_cols,
            "cat_cols": cat_cols,
            "date_cols": date_cols,
        }

    @staticmethod
    def _safe_val(v: Any) -> Any:
        try:
            if pd.isna(v):
                return None
        except (TypeError, ValueError):
            pass
        if isinstance(v, (pd.Timestamp,)):
            return v.isoformat()
        if isinstance(v, (np.integer,)):
            return int(v)
        if isinstance(v, (np.floating,)):
            return float(v)
        return v

    @staticmethod
    def _to_json(fig: go.Figure) -> str:
        raw = fig.to_dict()

        def _fix(obj: Any) -> Any:
            if isinstance(obj, dict):
                return {k: _fix(v) for k, v in obj.items()}
            if isinstance(obj, (list, tuple)):
                return [_fix(i) for i in obj]
            if isinstance(obj, np.integer):
                return int(obj)
            if isinstance(obj, np.floating):
                return None if (np.isnan(obj) or np.isinf(obj)) else float(obj)
            if isinstance(obj, np.ndarray):
                return _fix(obj.tolist())
            if isinstance(obj, pd.Timestamp):
                return obj.isoformat()
            try:
                if pd.isna(obj):
                    return None
            except (TypeError, ValueError):
                pass
            return obj

        clean = _fix(raw)
        text = json.dumps(clean, default=str, ensure_ascii=False)
        # Replace JS-invalid tokens
        text = re.sub(r"\bNaN\b", "null", text)
        text = re.sub(r"\bInfinity\b", "null", text)
        text = re.sub(r"\b-Infinity\b", "null", text)
        return text
