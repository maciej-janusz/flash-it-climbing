from contextlib import asynccontextmanager
from typing import AsyncIterator
import logging

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.util import get_remote_address
from slowapi.errors import RateLimitExceeded
from slowapi.middleware import SlowAPIMiddleware
from fastapi_cache import FastAPICache
from fastapi_cache.backends.inmemory import InMemoryBackend

from app.models.betadocs import BetaDocument
from app.models.topos import TopoDocument
from app.models.likes import BetaLike, TopoLike
from app.models.users import UserDocument
from app.models.chat import Conversation, Message

from app.core.config import get_settings
from app.db.mongo import create_client, init_beanie_for_models
from app.db.seeder import seed_countries
from app.models.routebase import RouteDocument, CragDocument, CountryDocument
from app.models.tags import TagDocument
from app.api.v1.endpoints.routebase import router as routebase_router
from app.api.v1.endpoints.betadocs import router as betadocs_router
from app.api.v1.endpoints.topos import router as topos_router
from app.api.v1.endpoints.metadata import router as metadata_router
from app.api.v1.endpoints.chat import router as chat_router
from app.api.v1.endpoints.chat.ws import manager as chat_ws_manager
from app.api.v1.endpoints.recommendations import router as recommendations_router

from app.auth.auth_router import router as auth_router
from starlette.middleware.sessions import SessionMiddleware
from app.services.storage import StorageService
from app.core.logging import setup_logging

setup_logging()
logger = logging.getLogger("flashit")

@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    settings = get_settings()
    client = create_client()
    db = client[settings.mongo_db]

    await init_beanie_for_models(db, [RouteDocument, CragDocument, CountryDocument, UserDocument, BetaDocument, TopoDocument, BetaLike, TopoLike, Conversation, Message, TagDocument])
    await seed_countries()
    await StorageService.initialize_bucket()
    await chat_ws_manager.startup()
    FastAPICache.init(InMemoryBackend(), prefix="fastapi-cache")

    try:
        yield
    finally:
        client.close()
        await chat_ws_manager.shutdown()

        
settings = get_settings()

limiter = Limiter(key_func=get_remote_address, default_limits=["100/minute"])
app = FastAPI(title=settings.app_name, lifespan=lifespan)
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)
app.add_middleware(SlowAPIMiddleware)

@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    logger.error(f"Unhandled error on {request.method} {request.url.path}: {exc}", exc_info=exc)
    return JSONResponse(
        status_code=500,
        content={"detail": [{"msg": "Internal Server Error", "type": "server_error"}]}
    )

@app.middleware("http")
async def add_security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["X-XSS-Protection"] = "1; mode=block"
    return response

app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.frontend_url, "http://localhost:3000", "http://127.0.0.1:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.add_middleware(
    SessionMiddleware, 
    secret_key=settings.auth_secret, 
    https_only=settings.api_base_url.startswith("https://"),
    same_site="lax"
)

app.include_router(routebase_router)
app.include_router(betadocs_router)
app.include_router(topos_router)
app.include_router(recommendations_router)
app.include_router(metadata_router, prefix="/v1/metadata")
app.include_router(chat_router, prefix="/v1/chat")

app.include_router(auth_router, prefix="/auth")

# Apply strict rate limits to sensitive routes
for route in app.routes:
    if hasattr(route, "path"):
        if route.path in ["/auth/jwt/login", "/auth/register"]:
            route.endpoint = limiter.limit("5/minute")(route.endpoint)
        elif route.path == "/auth/request-verify-token":
            route.endpoint = limiter.limit("3/minute")(route.endpoint)
