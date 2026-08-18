import pytest
from httpx import AsyncClient

from app.main import app


@pytest.mark.asyncio
async def test_health_ok_when_db_reachable(client: AsyncClient, db):
    app.state.db = db
    res = await client.get("/health")
    assert res.status_code == 200
    assert res.json() == {"status": "ok"}


@pytest.mark.asyncio
async def test_health_unhealthy_when_db_unset(client: AsyncClient):
    if hasattr(app.state, "db"):
        del app.state.db
    res = await client.get("/health")
    assert res.status_code == 503
