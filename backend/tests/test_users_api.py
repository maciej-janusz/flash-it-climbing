import pytest
from httpx import AsyncClient
from unittest.mock import patch

@pytest.mark.asyncio
async def test_upload_avatar(client, test_user):
    file_content = b"fake image content"
    files = {"file": ("avatar.jpg", file_content, "image/jpeg")}
    
    with patch("app.auth.auth_router.StorageService.upload_image") as mock_upload:
        mock_upload.return_value = ("http://fake-s3/bucket/avatars/fake.jpg", 100, 100)
        response = client.post("/auth/users/me/avatar", files=files)
        assert response.status_code == 200
        data = response.json()
        assert "picture" in data
        assert data["picture"] == "http://fake-s3/bucket/avatars/fake.jpg"
    
    await test_user.sync()
    assert test_user.picture == data["picture"]

@pytest.mark.asyncio
async def test_delete_avatar(client, test_user):
    # First assign a picture
    test_user.picture = "http://fake-s3/bucket/avatars/fake.jpg"
    await test_user.save()
    
    with patch("app.auth.auth_router.StorageService.delete_file") as mock_delete:
        response = client.delete("/auth/users/me/avatar")
        assert response.status_code == 200
        assert response.json() == {"status": "ok"}
        
    await test_user.sync()
    assert test_user.picture is None
