from contextlib import asynccontextmanager
from typing import AsyncIterator

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.models.betadocs import BetaDocument
from app.models.likes import BetaLike
from app.models.users import UserDocument

from app.core.config import get_settings
from app.db.mongo import create_client, init_beanie_for_models
from app.db.seeder import seed_countries
from app.models.routebase import RouteDocument, CragDocument, CountryDocument
from app.api.v1.endpoints.routebase import router as routebase_router
from app.api.v1.endpoints.betadocs import router as betadocs_router

from app.auth.auth_router import router as auth_router
from starlette.middleware.sessions import SessionMiddleware
from app.services.storage import StorageService

@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    settings = get_settings()
    client = create_client()
    db = client[settings.mongo_db]

    await init_beanie_for_models(db, [RouteDocument, CragDocument, CountryDocument, UserDocument, BetaDocument, BetaLike])
    await seed_countries()
    await StorageService.initialize_bucket()

    try:
        yield
    finally:
        client.close()

        
settings = get_settings()

app = FastAPI(title=settings.app_name, lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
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

app.include_router(auth_router, prefix="/auth")
