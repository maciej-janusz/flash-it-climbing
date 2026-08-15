import pytest
from httpx import AsyncClient
from app.models.users import UserDocument

@pytest.mark.asyncio
async def test_single_char_first_name_and_last_name_update(auth_client: AsyncClient, test_user: UserDocument):
    res = await auth_client.patch("/auth/users/me", json={"first_name": "A", "last_name": "B"})
    assert res.status_code == 200
    data = res.json()
    assert data["first_name"] == "A"
    assert data["last_name"] == "B"
