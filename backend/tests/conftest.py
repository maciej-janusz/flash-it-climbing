import os

# Must run before `app.main` is imported: prevents local test runs from
# initializing a real Sentry client (and sending test-run noise to it) when
# a developer's .env happens to have a real SENTRY_DSN set for the dev stack.
os.environ["SENTRY_DSN"] = ""

import pytest
import asyncio
import pytest_asyncio
from mongomock_motor import AsyncMongoMockClient
from beanie import init_beanie
from fastapi.testclient import TestClient

from app.main import app
from app.models.users import UserDocument, UserNameHistory
from app.models.routebase import RouteDocument, CragDocument, CountryDocument, CragLocationHistory
from app.models.betadocs import BetaDocument
from app.models.topos import TopoDocument
from app.models.likes import BetaLike, TopoLike
from app.models.comments import BetaComment, TopoComment
from app.models.chat import Conversation, Message
from app.models.moderation import ReportDocument
from app.models.tags import TagDocument
from app.models.migrations import AppliedMigration


@pytest.fixture(scope="session")
def event_loop():
    try:
        loop = asyncio.get_running_loop()
    except RuntimeError:
        loop = asyncio.new_event_loop()
    yield loop
    loop.close()

@pytest_asyncio.fixture(scope="function", autouse=True)
async def db():
    client = AsyncMongoMockClient()
    await init_beanie(
        database=client.test_db,
        document_models=[RouteDocument, CragDocument, CountryDocument, CragLocationHistory, UserDocument, UserNameHistory, BetaDocument, TopoDocument, BetaLike, TopoLike, BetaComment, TopoComment, Conversation, Message, ReportDocument, TagDocument, AppliedMigration]
    )
    yield client.test_db

@pytest_asyncio.fixture(scope="function")
async def test_user(db):
    user = UserDocument(
        email="testuser@example.com",
        hashed_password="hashedpassword123",
        is_active=True,
        is_superuser=False,
        is_verified=True,
        full_name="Test User",
    )
    await user.insert()
    return user

@pytest_asyncio.fixture(scope="function")
async def other_user(db):
    user = UserDocument(
        email="otheruser@example.com",
        hashed_password="hashedpassword123",
        is_active=True,
        is_superuser=False,
        is_verified=True,
        full_name="Other User",
    )
    await user.insert()
    return user

@pytest_asyncio.fixture(scope="function")
async def test_superuser(db):
    user = UserDocument(
        email="superuser@example.com",
        hashed_password="hashedpassword123",
        is_active=True,
        is_superuser=True,
        is_verified=True,
        full_name="Super User",
    )
    await user.insert()
    return user

@pytest_asyncio.fixture(scope="function")
async def superuser_client(test_superuser):
    from httpx import AsyncClient, ASGITransport
    from contextlib import asynccontextmanager

    @asynccontextmanager
    async def dummy_lifespan(app):
        yield

    original_lifespan = app.router.lifespan_context
    app.router.lifespan_context = dummy_lifespan

    from app.auth.auth_config import get_jwt_strategy
    jwt_strategy = get_jwt_strategy()
    token = await jwt_strategy.write_token(test_superuser)

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test", cookies={"flashit_token": token}) as ac:
        yield ac

    app.router.lifespan_context = original_lifespan

@pytest_asyncio.fixture(scope="function")
async def test_route(db):
    from app.schemas.routebase import RouteType
    from beanie import PydanticObjectId
    route = RouteDocument(
        name="Test Route",
        grade="6a",
        crag_id=PydanticObjectId(),
        crag_name="Test Crag",
        type=RouteType.LEAD
    )
    await route.insert()
    return route

@pytest_asyncio.fixture(scope="function")
async def client():
    from httpx import AsyncClient, ASGITransport
    from contextlib import asynccontextmanager
    
    @asynccontextmanager
    async def dummy_lifespan(app):
        yield
        
    original_lifespan = app.router.lifespan_context
    app.router.lifespan_context = dummy_lifespan
    
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        yield ac
        
    app.router.lifespan_context = original_lifespan

@pytest_asyncio.fixture(scope="function")
async def auth_client(test_user):
    from httpx import AsyncClient, ASGITransport
    from app.api.v1.endpoints.betadocs.deps import current_active_user as betadocs_user
    from app.api.v1.endpoints.topos.deps import current_active_user as topos_user
    from app.api.v1.endpoints.routebase import current_active_user as routebase_user
    from app.api.v1.endpoints.routebase import current_active_verified_user as routebase_verified
    from app.api.v1.endpoints.routebase import current_superuser as routebase_super
    from app.auth.auth_router import current_active_user as auth_router_user
    
    from contextlib import asynccontextmanager
    
    @asynccontextmanager
    async def dummy_lifespan(app):
        yield
        
    original_lifespan = app.router.lifespan_context
    app.router.lifespan_context = dummy_lifespan
    
    from app.auth.auth_config import get_jwt_strategy, fastapi_users
    jwt_strategy = get_jwt_strategy()
    token = await jwt_strategy.write_token(test_user)
    
    fu_active_user = fastapi_users.current_user(active=True)
    
    app.dependency_overrides[betadocs_user] = lambda: test_user
    app.dependency_overrides[topos_user] = lambda: test_user
    app.dependency_overrides[routebase_user] = lambda: test_user
    app.dependency_overrides[routebase_verified] = lambda: test_user
    app.dependency_overrides[routebase_super] = lambda: test_user
    app.dependency_overrides[auth_router_user] = lambda: test_user
    app.dependency_overrides[fu_active_user] = lambda: test_user
    
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test", cookies={"flashit_token": token}) as ac:
        yield ac
        
    app.dependency_overrides.clear()
    app.router.lifespan_context = original_lifespan


@pytest.fixture(scope="function", autouse=True)
def mock_s3():
    import boto3
    from moto import mock_aws
    from app.core.config import get_settings
    
    settings = get_settings()
    original_endpoint = settings.s3_endpoint_url
    settings.s3_endpoint_url = None
    
    with mock_aws():
        s3 = boto3.client(
            "s3",
            aws_access_key_id=settings.s3_access_key,
            aws_secret_access_key=settings.s3_secret_key,
            region_name=settings.s3_region
        )
        s3.create_bucket(Bucket=settings.s3_bucket_name)
        yield s3
        
    settings.s3_endpoint_url = original_endpoint
