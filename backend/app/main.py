import logging
from contextlib import asynccontextmanager
from typing import AsyncGenerator

import sentry_sdk
from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from slowapi import Limiter
from slowapi.util import get_remote_address
from fastapi_cache import FastAPICache
from fastapi_cache.backends.inmemory import InMemoryBackend

from app.core.config import get_settings
from app.core.logging import setup_logging
from app.core.exceptions import setup_exception_handlers
from app.core.middleware import setup_middlewares
from app.api.router import api_router, apply_route_rate_limits

from app.db.mongo import create_client, init_beanie_for_models
from app.db.seeder import seed_countries
from app.services.storage import StorageService
from app.api.v1.endpoints.chat.ws import manager as chat_ws_manager

# Import all Beanie Models
from app.models.routebase import RouteDocument, CragDocument, CountryDocument, CragLocationHistory
from app.models.users import UserDocument, UserNameHistory
from app.models.betadocs import BetaDocument
from app.models.topos import TopoDocument
from app.models.likes import BetaLike, TopoLike
from app.models.chat import Conversation, Message
from app.models.tags import TagDocument
from app.models.moderation import ReportDocument

setup_logging()
logger = logging.getLogger("flashit")

@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncGenerator[None, None]:
    settings = get_settings()
    client = create_client()
    db = client[settings.mongo_db]
    app.state.db = db

    await init_beanie_for_models(
        db,
        [
            RouteDocument, CragDocument, CountryDocument, CragLocationHistory, UserDocument,
            UserNameHistory, BetaDocument, TopoDocument, BetaLike,
            TopoLike, Conversation, Message, TagDocument, ReportDocument
        ]
    )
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

if settings.sentry_dsn:
    sentry_sdk.init(
        dsn=settings.sentry_dsn,
        environment=settings.environment,
        traces_sample_rate=0.1,
        send_default_pii=False,
    )

limiter = Limiter(key_func=get_remote_address, default_limits=["100/minute"])

app = FastAPI(title=settings.app_name, lifespan=lifespan)

# Setup core modules
setup_middlewares(app, settings, limiter)
setup_exception_handlers(app)

@app.get("/health")
async def health_check(request: Request):
    try:
        await request.app.state.db.command("ping")
    except Exception:
        return JSONResponse(status_code=503, content={"status": "unhealthy", "database": "unreachable"})
    return {"status": "ok"}

# Include API routes
app.include_router(api_router)

# Apply route-level rate limits
apply_route_rate_limits(app.routes, limiter)
