import pytest
from httpx import AsyncClient
from io import BytesIO
from unittest.mock import AsyncMock

@pytest.mark.asyncio
async def test_upload_avatar(auth_client: AsyncClient, monkeypatch):
    # Mock the storage service
    monkeypatch.setattr(
        "app.services.storage.StorageService.upload_image",
        AsyncMock(return_value=("https://example.com/avatar.png", 100, 100))
    )
    
    # Create a minimal PNG
    png_content = (
        b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01"
        b"\x08\x06\x00\x00\x00\x1f\x15\xc4\x89\x00\x00\x00\nIDATx\x9cc\x00\x01\x00"
        b"\x00\x05\x00\x01\r\n-\xb4\x00\x00\x00\x00IEND\xaeB`\x82"
    )
    
    files = {"file": ("avatar.png", png_content, "image/png")}
    response = await auth_client.post("/auth/users/me/avatar", files=files)
    
    assert response.status_code == 200
    data = response.json()
    assert data["picture"] == "https://example.com/avatar.png"

@pytest.mark.asyncio
async def test_upload_avatar_invalid_type(auth_client: AsyncClient):
    files = {"file": ("avatar.txt", b"hello", "text/plain")}
    response = await auth_client.post("/auth/users/me/avatar", files=files)
    
    assert response.status_code == 400
    assert "image" in response.json()["detail"][0]["msg"].lower()

@pytest.mark.asyncio
async def test_delete_avatar(auth_client: AsyncClient, monkeypatch):
    # First mock upload and upload an avatar
    monkeypatch.setattr(
        "app.services.storage.StorageService.upload_image",
        AsyncMock(return_value=("https://example.com/avatar.png", 100, 100))
    )
    png_content = (
        b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01"
        b"\x08\x06\x00\x00\x00\x1f\x15\xc4\x89\x00\x00\x00\nIDATx\x9cc\x00\x01\x00"
        b"\x00\x05\x00\x01\r\n-\xb4\x00\x00\x00\x00IEND\xaeB`\x82"
    )
    files = {"file": ("avatar.png", png_content, "image/png")}
    await auth_client.post("/auth/users/me/avatar", files=files)
    
    # Mock delete
    monkeypatch.setattr(
        "app.services.storage.StorageService.delete_file",
        AsyncMock(return_value=True)
    )
    
    response = await auth_client.delete("/auth/users/me/avatar")
    assert response.status_code == 200

@pytest.mark.asyncio
async def test_delete_avatar_no_avatar(auth_client: AsyncClient):
    response = await auth_client.delete("/auth/users/me/avatar")
    assert response.status_code == 200

@pytest.mark.asyncio
async def test_upload_avatar_unauthenticated(client: AsyncClient):
    png_content = (
        b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01"
        b"\x08\x06\x00\x00\x00\x1f\x15\xc4\x89\x00\x00\x00\nIDATx\x9cc\x00\x01\x00"
        b"\x00\x05\x00\x01\r\n-\xb4\x00\x00\x00\x00IEND\xaeB`\x82"
    )
    files = {"file": ("avatar.png", png_content, "image/png")}
    response = await client.post("/auth/users/me/avatar", files=files)
    
    assert response.status_code == 401
