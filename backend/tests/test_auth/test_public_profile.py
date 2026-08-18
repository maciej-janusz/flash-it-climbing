import pytest
from httpx import AsyncClient
from app.models.users import UserDocument


@pytest.mark.asyncio
async def test_get_public_user_includes_created_at(client: AsyncClient, db):
    user = UserDocument(
        email="publicuser@example.com",
        hashed_password="hashedpassword123",
        is_active=True,
        is_verified=True,
        full_name="Public User",
    )
    await user.insert()

    response = await client.get(f"/auth/users/public/{user.id}")

    assert response.status_code == 200
    data = response.json()
    assert data["full_name"] == "Public User"
    assert "email" not in data
    assert data["created_at"] is not None


@pytest.mark.asyncio
async def test_get_public_user_inactive_returns_404(client: AsyncClient, db):
    user = UserDocument(
        email="inactive@example.com",
        hashed_password="hashedpassword123",
        is_active=False,
        is_verified=True,
        full_name="Inactive User",
    )
    await user.insert()

    response = await client.get(f"/auth/users/public/{user.id}")

    assert response.status_code == 404
