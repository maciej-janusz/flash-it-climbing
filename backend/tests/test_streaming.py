import pytest
from unittest.mock import patch, MagicMock
from fastapi import HTTPException
from app.services.streaming import StreamingService

@pytest.mark.asyncio
async def test_extract_unsupported_url():
    with pytest.raises(HTTPException) as exc:
        await StreamingService.extract_video_metadata("https://example.com/video")
    assert exc.value.status_code == 400
    assert "Unsupported video streaming platform" in exc.value.detail

@pytest.mark.asyncio
@patch("httpx.AsyncClient.get")
async def test_extract_youtube_valid(mock_get):
    mock_response = MagicMock()
    mock_response.status_code = 200
    mock_response.json.return_value = {
        "thumbnail_url": "https://img.youtube.com/vi/dQw4w9WgXcQ/hqdefault.jpg"
    }
    mock_get.return_value = mock_response

    url = "https://www.youtube.com/watch?v=dQw4w9WgXcQ"
    result = await StreamingService.extract_video_metadata(url)
    
    assert result["video_url"] == url
    assert result["thumbnail_url"] == "https://img.youtube.com/vi/dQw4w9WgXcQ/hqdefault.jpg"
    assert result["duration_seconds"] == 0

@pytest.mark.asyncio
@patch("httpx.AsyncClient.get")
async def test_extract_youtube_invalid(mock_get):
    mock_response = MagicMock()
    mock_response.status_code = 404
    mock_get.return_value = mock_response

    with pytest.raises(HTTPException) as exc:
        await StreamingService.extract_video_metadata("https://youtu.be/invalid")
    assert exc.value.status_code == 400
    assert "Invalid or private YouTube URL" in exc.value.detail

@pytest.mark.asyncio
@patch("httpx.AsyncClient.get")
async def test_extract_vimeo_valid(mock_get):
    mock_response = MagicMock()
    mock_response.status_code = 200
    mock_response.json.return_value = {
        "thumbnail_url": "https://i.vimeocdn.com/video/12345_640.jpg",
        "duration": 120
    }
    mock_get.return_value = mock_response

    url = "https://vimeo.com/12345"
    result = await StreamingService.extract_video_metadata(url)
    
    assert result["video_url"] == url
    assert result["thumbnail_url"] == "https://i.vimeocdn.com/video/12345_640.jpg"
    assert result["duration_seconds"] == 120

@pytest.mark.asyncio
@patch("httpx.AsyncClient.get")
async def test_extract_vimeo_network_error(mock_get):
    import httpx
    mock_get.side_effect = httpx.RequestError("Network Error")

    with pytest.raises(HTTPException) as exc:
        await StreamingService.extract_video_metadata("https://vimeo.com/12345")
    assert exc.value.status_code == 400
    assert "Failed to connect to Vimeo" in exc.value.detail
