"""OpenTelemetry Tracing Configuration Module."""
import os
import logging
from opentelemetry import trace
from opentelemetry.sdk.resources import Resource
from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.sdk.trace.export import BatchSpanProcessor
from opentelemetry.exporter.otlp.proto.http.trace_exporter import OTLPSpanExporter
from opentelemetry.instrumentation.fastapi import FastAPIInstrumentor
from opentelemetry.instrumentation.httpx import HTTPXClientInstrumentor
from opentelemetry.instrumentation.requests import RequestsInstrumentor

logger = logging.getLogger(__name__)

_tracer_provider = None

def get_tracer_provider():
    """Get the TracerProvider we created."""
    global _tracer_provider
    if _tracer_provider is None:
        return trace.get_tracer_provider()
    return _tracer_provider

def setup_tracing(service_name=None, service_environment=None, otlp_endpoint=None, otlp_timeout=None):
    """Initialize OpenTelemetry tracing."""
    try:
        tracing_enabled = os.getenv("OTEL_TRACING_ENABLED", "true").lower() == "true"
        if not tracing_enabled:
            logger.info("OpenTelemetry tracing is disabled")
            return False
        
        _service_name = service_name or os.getenv("OTEL_SERVICE_NAME", "edgeinsights-backend")
        _service_environment = service_environment or os.getenv("OTEL_ENVIRONMENT", "dev")
        _otlp_endpoint = otlp_endpoint or os.getenv("OTEL_EXPORTER_OTLP_ENDPOINT")
        _otlp_timeout = otlp_timeout or int(os.getenv("OTEL_EXPORTER_OTLP_TIMEOUT", "10"))
        
        if not _otlp_endpoint:
            logger.warning("OTEL_EXPORTER_OTLP_ENDPOINT not set. Tracing disabled.")
            return False
        
        resource = Resource.create({
            "service.name": _service_name,
            "service.environment": _service_environment,
        })
        
        otlp_exporter = OTLPSpanExporter(endpoint=_otlp_endpoint, timeout=_otlp_timeout)
        span_processor = BatchSpanProcessor(otlp_exporter)
        
        tracer_provider = TracerProvider(resource=resource)
        tracer_provider.add_span_processor(span_processor)
        trace.set_tracer_provider(tracer_provider)
        
        global _tracer_provider
        _tracer_provider = tracer_provider
        
        try:
            HTTPXClientInstrumentor().instrument(tracer_provider=tracer_provider)
        except Exception as e:
            logger.debug(f"HTTPXClientInstrumentor failed: {e}")
        
        try:
            RequestsInstrumentor().instrument(tracer_provider=tracer_provider)
        except Exception as e:
            logger.debug(f"RequestsInstrumentor failed: {e}")
        
        logger.info(f"OpenTelemetry tracing initialized: service={_service_name}, endpoint={_otlp_endpoint}")
        return True
        
    except Exception as e:
        logger.error(f"Failed to initialize OpenTelemetry tracing: {e}")
        return False

def instrument_fastapi_app(app):
    """Instrument a FastAPI application for tracing."""
    try:
        tracer_provider = get_tracer_provider()
        if tracer_provider and hasattr(tracer_provider, 'resource'):
            FastAPIInstrumentor.instrument_app(app, tracer_provider=tracer_provider)
            service_name = tracer_provider.resource.attributes.get("service.name", "unknown")
            logger.info(f"FastAPI instrumented (service.name={service_name})")
        else:
            logger.debug("Tracing not initialized, skipping FastAPI instrumentation")
    except Exception as e:
        logger.warning(f"Failed to instrument FastAPI app: {e}")

def flush_traces(timeout_millis=5000):
    """Force flush all pending spans."""
    try:
        tracer_provider = get_tracer_provider()
        if tracer_provider and hasattr(tracer_provider, 'force_flush'):
            success = tracer_provider.force_flush(timeout_millis)
            if success:
                logger.debug("Traces flushed successfully")
            else:
                logger.warning("Trace flush timed out")
            return success
        return False
    except Exception as e:
        logger.error(f"Failed to flush traces: {e}")
        return False
