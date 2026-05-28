"""Convert a Plotly figure dict (from backend `plot_json`) into a standalone HTML doc.

`HtmlPreviewDirect.js` in the UI:
  1. Fetches this HTML, extracts <script> tags, runs them.
  2. Looks for `.js-plotly-plot` elements after scripts finish.
  3. Calls `Plotly.relayout` on each.

So the HTML just needs to load plotly.min.js, then `Plotly.newPlot(div, data, layout)`.
"""
import json
import uuid
from typing import Any


PLOTLY_CDN = "https://cdn.plot.ly/plotly-2.35.2.min.js"


def plot_json_to_html(plot: Any) -> str:
    """Return a self-contained HTML document that renders the given Plotly figure.

    Each render gets a unique container id so multiple charts in the same DOM
    don't collide.
    """
    if isinstance(plot, str):
        plot_dict = json.loads(plot)
    else:
        plot_dict = plot

    data = plot_dict.get("data", [])
    layout = plot_dict.get("layout", {})

    payload = json.dumps({"data": data, "layout": layout})
    plot_id = f"plot_{uuid.uuid4().hex}"

    return f"""<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<style>
  body {{ margin: 0; padding: 0; font-family: Arial, sans-serif; }}
  #{plot_id} {{ width: 100%; min-height: 420px; }}
</style>
<script src="{PLOTLY_CDN}"></script>
</head>
<body>
<div id="{plot_id}" class="js-plotly-plot"></div>
<script>
(function() {{
  var payload = {payload};
  var el = document.getElementById('{plot_id}');
  function render() {{
    Plotly.newPlot(el, payload.data, payload.layout, {{responsive: true, displayModeBar: true}});
  }}
  if (window.Plotly) {{ render(); }}
  else {{
    var t = setInterval(function() {{
      if (window.Plotly) {{ clearInterval(t); render(); }}
    }}, 50);
  }}
}})();
</script>
</body>
</html>
"""
