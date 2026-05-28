CHART_KEYWORDS = [
    "plot", "graph", "chart", "visualize", "visualise", "draw",
    "bar chart", "line chart", "pie chart", "histogram", "scatter",
    "scatter plot", "trend", "distribution", "compare visually",
    "over time", "show me a", "show a", "create a chart",
    "create a graph", "create a plot", "generate a chart",
    "generate a graph", "make a chart", "make a graph",
]


def wants_chart(question: str) -> bool:
    q = question.lower()
    return any(kw in q for kw in CHART_KEYWORDS)
