import pytest
from httpx import AsyncClient
from app.models.users import UserDocument

@pytest.mark.asyncio
async def test_full_name_update(auth_client: AsyncClient, test_user: UserDocument):
    res = await auth_client.patch("/auth/users/me", json={"full_name": "A B"})
    assert res.status_code == 200
    data = res.json()
    assert data["full_name"] == "A B"
