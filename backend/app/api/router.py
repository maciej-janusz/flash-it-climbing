from fastapi import APIRouter
from slowapi import Limiter

from app.api.v1.endpoints.routebase import router as routebase_router
from app.api.v1.endpoints.betadocs import router as betadocs_router
from app.api.v1.endpoints.topos import router as topos_router
from app.api.v1.endpoints.metadata import router as metadata_router
from app.api.v1.endpoints.chat import router as chat_router
from app.api.v1.endpoints.recommendations import router as recommendations_router
from app.api.v1.endpoints.sitemap import router as sitemap_router
from app.api.v1.endpoints.moderation import router as moderation_router
from app.api.v1.endpoints.admin import router as admin_router
from app.auth.auth_router import router as auth_router

api_router = APIRouter()

api_router.include_router(routebase_router, prefix="/v1/routebase")
api_router.include_router(betadocs_router, prefix="/v1/betadocs")
api_router.include_router(topos_router, prefix="/v1/topos")
api_router.include_router(recommendations_router, prefix="/v1/recommendations")
api_router.include_router(metadata_router, prefix="/v1/metadata")
api_router.include_router(chat_router, prefix="/v1/chat")
api_router.include_router(sitemap_router, prefix="/v1/sitemap", tags=["Sitemap"])
api_router.include_router(moderation_router, prefix="/v1/moderation")
api_router.include_router(admin_router, prefix="/v1/admin")
api_router.include_router(auth_router, prefix="/auth")

def apply_route_rate_limits(app_routes, limiter: Limiter) -> None:
    """Apply strict rate limits to sensitive authentication routes."""
    for route in app_routes:
        if hasattr(route, "path"):
            if route.path in ["/auth/jwt/login", "/auth/register"]:
                route.endpoint = limiter.limit("5/minute")(route.endpoint)
            elif route.path in ["/auth/request-verify-token", "/auth/forgot-password", "/auth/resend-verification"]:
                route.endpoint = limiter.limit("3/minute")(route.endpoint)
            elif route.path == "/auth/reset-password":
                route.endpoint = limiter.limit("5/minute")(route.endpoint)
            elif route.path == "/v1/moderation/reports" and "POST" in getattr(route, "methods", set()):
                route.endpoint = limiter.limit("20/hour")(route.endpoint)
            elif route.path in ["/v1/betadocs/beta/{beta_id}/comments", "/v1/topos/{topo_id}/comments"] and "POST" in getattr(route, "methods", set()):
                route.endpoint = limiter.limit("20/minute")(route.endpoint)
            elif route.path == "/v1/admin/notifications/email" and "POST" in getattr(route, "methods", set()):
                route.endpoint = limiter.limit("5/hour")(route.endpoint)
