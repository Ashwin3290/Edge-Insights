import logging
import os
from fastapi import Request
from starlette.middleware.base import BaseHTTPMiddleware
from aws_xray_sdk.core import xray_recorder
from aws_xray_sdk.core.exceptions.exceptions import AlreadyEndedException, SegmentNotFoundException
from opentelemetry import trace
from opentelemetry.trace.status import Status, StatusCode

ENV = os.getenv("ENV", "DEV").lower()
logger = logging.getLogger(__name__)

class XRayTracingMiddleware(BaseHTTPMiddleware):
    """Unified X-Ray and OpenTelemetry tracing middleware."""
    
    def __init__(self, app, service_name: str = "unified-backend"):
        super().__init__(app)
        self.service_name = service_name
        self.skip_paths = ["/health", "/docs", "/openapi.json", "/redoc", "/"]
        logger.info(f"✅ XRayTracingMiddleware initialized: {service_name}")
    
    async def dispatch(self, request: Request, call_next):
        if request.url.path in self.skip_paths:
            return await call_next(request)
        
        segment = None
        subsegment = None
        segment_ended = False
        is_lambda = os.getenv("AWS_LAMBDA_FUNCTION_NAME") is not None
        
        try:
            try:
                if is_lambda:
                    subsegment = xray_recorder.begin_subsegment(name=f"{self.service_name}-{request.url.path}")
                    logger.info(f"🔵 X-Ray subsegment created for {request.method} {request.url.path}")
                else:
                    segment = xray_recorder.begin_segment(name=self.service_name, traceid=None, parent_id=None)
                    logger.info(f"🔵 X-Ray segment created for {request.method} {request.url.path}")
            except Exception as e:
                logger.warning(f"Failed to create X-Ray segment/subsegment: {e}")
            
            active_entity = subsegment if is_lambda else segment
            
            if active_entity:
                try:
                    active_entity.put_http_meta('url', str(request.url))
                    active_entity.put_http_meta('method', request.method)
                except Exception:
                    pass
            
            response = await call_next(request)
            
            status_code = getattr(response, 'status_code', 500)
            span = trace.get_current_span()
            print(f"[MIDDLEWARE DEBUG] After call_next: span={span}, span_context={span.get_span_context() if span else 'N/A'}, is_recording={span.is_recording() if span else 'N/A'}")
            
            def safe_put_annotation(key: str, value) -> bool:
                if value is None:
                    return False
                try:
                    if active_entity:
                        active_entity.put_annotation(key, value)
                        logger.debug(f"✅ X-Ray annotation: {key}={value}")
                        return True
                except (AlreadyEndedException, SegmentNotFoundException):
                    logger.debug(f"⚠️ Entity already ended, skipping: {key}")
                except Exception as e:
                    logger.warning(f"⚠️ Failed X-Ray annotation {key}: {e}")
                return False
            
            def safe_span_attr(key: str, value):
                if value is None:
                    return
                try:
                    if span and span.is_recording():
                        span.set_attribute(key, value)
                        print(f"✅ OTEL span attr: {key}={value}")
                    else:
                        print(f"[MIDDLEWARE DEBUG] Cannot set span attr {key}: span={span}, recording={span.is_recording() if span else 'N/A'}")
                except Exception as e:
                    print(f"⚠️ Failed OTEL span attr {key}: {e}")
            
            if active_entity:
                try:
                    active_entity.put_http_meta('status', status_code)
                except Exception:
                    pass
            
            safe_put_annotation('http_status_code', status_code)
            safe_span_attr('http.status_code', status_code)
            safe_put_annotation('http_method', request.method)
            safe_span_attr('http.method', request.method)
            safe_put_annotation('request_success', status_code < 400)
            safe_span_attr('http.success', status_code < 400)
            safe_put_annotation('env', ENV)
            safe_span_attr('deployment.environment', ENV)
            
            if status_code >= 400:
                safe_put_annotation('error', True)
                safe_span_attr('error', True)
            if status_code >= 500:
                safe_put_annotation('fault', True)
                safe_span_attr('http.fault', True)
                if span and span.is_recording():
                    span.set_status(Status(StatusCode.ERROR))
            
            if hasattr(request.state, 'user') and request.state.user:
                user_payload = request.state.user
                user_id = user_payload.get('sub')
                if user_id:
                    safe_put_annotation('user_id', str(user_id))
                    safe_span_attr('user.id', str(user_id))
                
                user_email = user_payload.get('email') or user_payload.get('preferred_username')
                if user_email:
                    safe_put_annotation('user_email', user_email)
                    safe_span_attr('user.email', user_email)
                
                username = user_payload.get('preferred_username')
                if username:
                    safe_put_annotation('username', username)
                    safe_span_attr('user.name', username)
                
                issuer = user_payload.get('iss', '')
                if issuer:
                    realm = issuer.split('/')[-1] if '/' in issuer else issuer
                    safe_put_annotation('realm', realm)
                    safe_span_attr('auth.realm', realm)
                
                client_id = user_payload.get('azp')
                if client_id:
                    safe_put_annotation('client_id', client_id)
                    safe_span_attr('auth.client_id', client_id)
                
                safe_put_annotation('auth_mode', 'keycloak')
                safe_span_attr('auth.mode', 'keycloak')
            
            if hasattr(request.state, 'message_id') and request.state.message_id:
                print(f"[MIDDLEWARE DEBUG] Found message_id on request.state: {request.state.message_id}")
                safe_put_annotation('message_id', str(request.state.message_id))
                safe_span_attr('message_id', str(request.state.message_id))
                print(f"✅ Middleware set message_id: {request.state.message_id}")
            else:
                print(f"[MIDDLEWARE DEBUG] No message_id on request.state. hasattr={hasattr(request.state, 'message_id')}")
            
            logger.info(f"✅ Tracing complete for {request.url.path} [status={status_code}]")
            return response
            
        except Exception as e:
            if active_entity and not segment_ended:
                try:
                    active_entity.put_annotation('error', True)
                    active_entity.put_annotation('fault', True)
                    active_entity.put_annotation('error_type', type(e).__name__)
                    stack = xray_recorder.stack_trace()
                    active_entity.add_exception(e, stack)
                    logger.error(f"❌ Exception captured in X-Ray: {type(e).__name__}")
                except Exception:
                    pass
            
            span = trace.get_current_span()
            if span and span.is_recording():
                span.record_exception(e)
                span.set_status(Status(StatusCode.ERROR))
                span.set_attribute("error.type", type(e).__name__)
            raise
            
        finally:
            if not segment_ended:
                try:
                    if is_lambda and subsegment:
                        xray_recorder.end_subsegment()
                        logger.debug(f"🔵 X-Ray subsegment ended for {request.url.path}")
                    elif segment:
                        xray_recorder.end_segment()
                        logger.debug(f"🔵 X-Ray segment ended for {request.url.path}")
                    segment_ended = True
                except Exception as e:
                    logger.warning(f"Failed to end X-Ray entity: {e}")
