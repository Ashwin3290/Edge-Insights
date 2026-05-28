import logging
from aws_xray_sdk.core import xray_recorder
from opentelemetry import trace

logger = logging.getLogger(__name__)

def set_xray_annotation(key: str, value):
    """Set X-Ray annotation (indexed and searchable)."""
    if value is None:
        return
    
    if isinstance(value, str):
        xray_value = value[:250]
    elif isinstance(value, (int, float, bool)):
        xray_value = value
    else:
        xray_value = str(value)[:250]
    
    try:
        entity = xray_recorder.current_segment()
        if entity:
            safe_key = key.replace('.', '_')[:500]
            entity.put_annotation(safe_key, xray_value)
            logger.debug(f"✅ X-Ray annotation: {safe_key}={xray_value}")
        else:
            logger.warning(f"❌ No X-Ray segment for annotation: {key}")
    except Exception as e:
        logger.warning(f"❌ Failed X-Ray annotation {key}: {e}")

def set_xray_metadata(namespace: str, key: str, value):
    """Set X-Ray metadata (non-indexed)."""
    try:
        entity = xray_recorder.current_segment()
        if entity:
            entity.put_metadata(key, value, namespace)
            logger.debug(f"Set X-Ray metadata: {namespace}.{key}")
    except Exception as e:
        logger.debug(f"Failed to set X-Ray metadata {namespace}.{key}: {e}")

def get_current_trace_id() -> str:
    """Get the current X-Ray trace ID."""
    try:
        entity = xray_recorder.current_segment()
        if entity and hasattr(entity, 'trace_id'):
            trace_id = entity.trace_id
            return f"1-{trace_id[:8]}-{trace_id[8:]}"
    except Exception:
        pass
    
    try:
        span = trace.get_current_span()
        ctx = span.get_span_context()
        if ctx and ctx.trace_id != 0:
            trace_id_hex = format(ctx.trace_id, "032x")
            return f"1-{trace_id_hex[:8]}-{trace_id_hex[8:]}"
    except Exception:
        pass
    
    return "unknown"
