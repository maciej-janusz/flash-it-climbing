import pytest
import asyncio
import pytest_asyncio
from mongomock_motor import AsyncMongoMockClient
from beanie import init_beanie
from fastapi.testclient import TestClient

from app.main import app
from app.models.users import UserDocument
from app.models.routebase import RouteDocument, CragDocument, CountryDocument
from app.models.betadocs import BetaDocument
from app.models.topos import TopoDocument
from app.models.likes import BetaLike, TopoLike
from app.models.chat import Conversation, Message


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
        document_models=[RouteDocument, CragDocument, CountryDocument, UserDocument, BetaDocument, TopoDocument, BetaLike, TopoLike, Conversation, Message]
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
        first_name="Test",
        last_name="User"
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
        first_name="Other",
        last_name="User"
    )
    await user.insert()
    return user

@pytest_asyncio.fixture(scope="function")
async def test_route(db):
    from app.schemas.routebase import RouteType
    from beanie import PydanticObjectId
    route = RouteDocument(
        name="Test Route",
        grade="6a",
        crag_id=PydanticObjectId(),
        crag_name="Test Crag",
        type=RouteType.BOULDER
    )
    await route.insert()
    return route

@pytest_asyncio.fixture(scope="function")
async def client(test_user):
    from app.api.v1.endpoints.betadocs import current_active_user as betadocs_user
    from app.api.v1.endpoints.routebase import current_active_user as routebase_user
    from app.auth.auth_router import current_active_user as auth_router_user

    from contextlib import asynccontextmanager
    
    @asynccontextmanager
    async def dummy_lifespan(app):
        yield
        
    original_lifespan = app.router.lifespan_context
    app.router.lifespan_context = dummy_lifespan
    
    app.dependency_overrides[betadocs_user] = lambda: test_user
    app.dependency_overrides[routebase_user] = lambda: test_user
    app.dependency_overrides[auth_router_user] = lambda: test_user

    with TestClient(app) as c:
        yield c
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
