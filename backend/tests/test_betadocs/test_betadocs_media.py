import pytest
from fastapi import UploadFile
from io import BytesIO
from app.services.betadocs import BetaDocsCoreService, BetaDocsMediaService
from app.models.betadocs import BetaDocument
from app.schemas.betadocs import (
    BetaCreate,
    SectionInsert,
    RouteMedia,
    ImageMedia,
    MediaVideoUpdateRequest,
)

pytestmark = pytest.mark.asyncio

def create_test_image(width: int, height: int, format: str = "PNG") -> bytes:
    from PIL import Image
    img = Image.new("RGB", (width, height), color="red")
    out = BytesIO()
    img.save(out, format=format)
    return out.getvalue()

async def test_update_media_section(test_user, test_route):
    from unittest.mock import patch
    
    payload = BetaCreate(route_id=test_route.id)
    beta_data = await BetaDocsCoreService.create_beta(payload, test_user)
    beta_id_str = str(beta_data["id"])
    
    initial_media = RouteMedia(content=ImageMedia(url="http://dummy/image.jpg", width=100, height=100, alt_text="dummy"))
    media = await BetaDocsCoreService.insert_section(beta_id_str, SectionInsert(insert_at=-1, data=initial_media), test_user)

    real_image_bytes = create_test_image(800, 600, "PNG")
    upload_file_real = UploadFile(
        file=BytesIO(real_image_bytes),
        filename="real.png",
        headers={"content-type": "image/png"}
    )

    res = await BetaDocsMediaService.update_media_image(beta_id_str, media.id, upload_file_real, "A nice photo", test_user)
    assert res.width == 800
    assert res.alt_text == "A nice photo"
    
    db_beta = await BetaDocument.get(beta_data["id"])
    assert db_beta.items[0].content.url == res.url
    old_thumbnail = db_beta.items[0].content.thumbnail_url
    assert old_thumbnail
    
    with patch("app.services.streaming.StreamingService.extract_video_metadata") as mock_extract:
        mock_extract.return_value = {
            "video_url": "https://youtube.com/watch?v=123",
            "thumbnail_url": "http://thumb.jpg",
            "duration_seconds": 0
        }
        
        with patch("app.services.betadocs.media.StorageService.delete_file") as mock_delete:
            video_req = MediaVideoUpdateRequest(video_url="https://youtube.com/watch?v=123")
            video_res = await BetaDocsMediaService.update_media_video(beta_id_str, media.id, video_req, test_user)
            
            assert video_res.thumbnail_url == "http://thumb.jpg"
            # Both files the image section owned go, not just the full-size image.
            deleted = [c.args[0] for c in mock_delete.call_args_list]
            assert deleted == [res.url, old_thumbnail]
            
    db_beta = await BetaDocument.get(beta_data["id"])
    assert db_beta.items[0].content.video_url == "https://youtube.com/watch?v=123"

async def test_update_media_video_instagram_normalized_without_thumbnail(test_user, test_route):
    payload = BetaCreate(route_id=test_route.id)
    beta_data = await BetaDocsCoreService.create_beta(payload, test_user)
    beta_id_str = str(beta_data["id"])

    initial_media = RouteMedia(content=ImageMedia(url="", width=0, height=0, alt_text=""))
    media = await BetaDocsCoreService.insert_section(beta_id_str, SectionInsert(insert_at=-1, data=initial_media), test_user)

    video_req = MediaVideoUpdateRequest(video_url="https://www.instagram.com/reels/C8QwN1dy0qR/?igsh=abc")
    video_res = await BetaDocsMediaService.update_media_video(beta_id_str, media.id, video_req, test_user)

    assert video_res.video_url == "https://www.instagram.com/reel/C8QwN1dy0qR/"
    assert video_res.thumbnail_url == ""

    db_beta = await BetaDocument.get(beta_data["id"])
    assert db_beta.items[0].content.video_url == "https://www.instagram.com/reel/C8QwN1dy0qR/"
    assert not db_beta.thumbnail_url
