import logging
from contextlib import asynccontextmanager
from typing import AsyncGenerator

import redis.asyncio as redis
import sentry_sdk
from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from slowapi import Limiter
from slowapi.util import get_remote_address
from fastapi_cache import FastAPICache
from fastapi_cache.backends.redis import RedisBackend

from app.core.config import get_settings
from app.core.logging import setup_logging
from app.core.exceptions import setup_exception_handlers
from app.core.middleware import setup_middlewares
from app.api.router import api_router, apply_route_rate_limits

from app.db.mongo import create_client, init_beanie_for_models
from app.db.seeder import seed_countries, seed_tags
from app.services.storage import StorageService
from app.api.v1.endpoints.chat.ws import manager as chat_ws_manager

# Import all Beanie Models
from app.models.routebase import RouteDocument, CragDocument, CountryDocument, CragLocationHistory
from app.models.users import UserDocument, UserNameHistory
from app.models.betadocs import BetaDocument
from app.models.topos import TopoDocument
from app.models.likes import BetaLike, TopoLike
from app.models.comments import BetaComment, TopoComment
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
            TopoLike, BetaComment, TopoComment, Conversation, Message, TagDocument, ReportDocument
        ]
    )
    await seed_countries()
    await seed_tags()
    await StorageService.initialize_bucket()
    await chat_ws_manager.startup()

    # Cache in Redis rather than in-process: the recommendation cache is keyed per user,
    # so an in-memory backend grows unboundedly inside each worker and every worker
    # recomputes and stores its own copy.
    cache_redis = redis.from_url(settings.redis_url, encoding="utf8", decode_responses=False)
    FastAPICache.init(RedisBackend(cache_redis), prefix="fastapi-cache")

    try:
        yield
    finally:
        client.close()
        await chat_ws_manager.shutdown()
        await cache_redis.aclose()

settings = get_settings()

if settings.sentry_dsn:
    sentry_sdk.init(
        dsn=settings.sentry_dsn,
        environment=settings.environment,
        traces_sample_rate=0.1,
        send_default_pii=False,
    )

# Rate-limit counters live in Redis so the limits hold across workers and survive a
# restart; an in-process store would give each worker its own full allowance.
limiter = Limiter(
    key_func=get_remote_address,
    default_limits=["100/minute"],
    storage_uri=settings.redis_url,
    # If Redis is unreachable, keep enforcing the limits from process memory rather
    # than failing every request — and never let a storage hiccup turn into a 500.
    in_memory_fallback_enabled=True,
    swallow_errors=True,
)

app = FastAPI(
    title=settings.app_name,
    lifespan=lifespan,
    # The interactive docs enumerate every endpoint and schema; keep them off the
    # public deployment and available locally.
    docs_url=None if settings.is_production else "/docs",
    redoc_url=None if settings.is_production else "/redoc",
    openapi_url=None if settings.is_production else "/openapi.json",
)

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
