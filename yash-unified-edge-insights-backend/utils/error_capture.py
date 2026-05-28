import logging
import json
from typing import Dict, Any
from opentelemetry import trace
from opentelemetry.trace.status import Status, StatusCode
from utils.otel_utils import set_xray_annotation

logger = logging.getLogger(__name__)

def capture_http_error_details(status_code: int, error_details: Dict[str, Any] = None):
    """Capture HTTP error details as searchable annotations."""
    try:
        set_xray_annotation("error_occurred", True)
        set_xray_annotation("error_status_code", status_code)

        span = trace.get_current_span()
        if span and span.is_recording():
            span.set_attribute("http.status_code", status_code)
            span.set_attribute("error.occurred", True)
            if status_code >= 500:
                span.set_status(Status(StatusCode.ERROR))
        
        if status_code >= 500:
            set_xray_annotation("error_category", "server_error")
            set_xray_annotation("error_severity", "critical")
        elif status_code >= 400:
            set_xray_annotation("error_category", "client_error")
            set_xray_annotation("error_severity", "medium")
        
        if error_details:
            if "message" in error_details:
                set_xray_annotation("error_message", str(error_details["message"])[:200])
                if span and span.is_recording():
                    span.set_attribute("error.message", str(error_details["message"])[:200])
            
            if "error_key" in error_details:
                set_xray_annotation("error_key", str(error_details["error_key"]))
        
        error_type_map = {
            400: "bad_request", 401: "unauthorized", 403: "forbidden",
            404: "not_found", 422: "validation_error", 500: "internal_server_error",
            502: "bad_gateway", 503: "service_unavailable"
        }
        
        if status_code in error_type_map:
            set_xray_annotation("error_type", error_type_map[status_code])
            if span and span.is_recording():
                span.set_attribute("error.type", error_type_map[status_code])
        
        logger.info(f"✅ Captured error annotations for status {status_code}")
        
    except Exception as e:
        logger.warning(f"❌ Failed to capture error details: {e}")

def capture_validation_error(validation_errors: list):
    """Capture FastAPI validation errors (422)."""
    try:
        set_xray_annotation("validation_error", True)
        set_xray_annotation("error_type", "validation_error")
        span = trace.get_current_span()
        if span and span.is_recording():
            span.set_attribute("validation.error", True)
        
        failed_fields = []
        for error in validation_errors[:5]:
            if "loc" in error and error["loc"]:
                field_name = ".".join(str(loc) for loc in error["loc"])
                failed_fields.append(field_name)
        
        if failed_fields:
            set_xray_annotation("validation_failed_fields", ",".join(failed_fields)[:200])
        
        logger.info(f"✅ Captured validation error annotations")
        
    except Exception as e:
        logger.warning(f"❌ Failed to capture validation error: {e}")

def capture_external_api_error(api_name: str, status_code: int, error_message: str):
    """Capture errors from external API calls."""
    try:
        set_xray_annotation("external_api_error", True)
        set_xray_annotation("external_api_name", api_name[:100])
        set_xray_annotation("external_api_status", status_code)
        
        span = trace.get_current_span()
        if span and span.is_recording():
            span.set_attribute("external.api.error", True)
            span.set_attribute("external.api.name", api_name[:100])
            if status_code >= 500:
                span.set_status(Status(StatusCode.ERROR))
        
        logger.info(f"✅ Captured external API error for {api_name}")
        
    except Exception as e:
        logger.warning(f"❌ Failed to capture external API error: {e}")
