from fastapi import APIRouter, Depends, File, UploadFile, Form
from app.services.betadocs import BetaDocsMediaService
from app.schemas.betadocs import MediaImageUpdateResponse, MediaVideoUpdateRequest, VideoMedia
from .deps import current_active_verified_user

router = APIRouter()

@router.put("/{beta_id}/section/{section_id}/media/image", response_model=MediaImageUpdateResponse)
async def update_media_image(
    beta_id: str,
    section_id: int,
    file: UploadFile = File(...),
    alt_text: str = Form(""),
    user = Depends(current_active_verified_user)
):
    """Uploads an image for the media section"""
    return await BetaDocsMediaService.update_media_image(beta_id, section_id, file, alt_text, user)

@router.put("/{beta_id}/section/{section_id}/media/video", response_model=VideoMedia)
async def update_media_video(
    beta_id: str,
    section_id: int,
    payload: MediaVideoUpdateRequest,
    user = Depends(current_active_verified_user)
):
    """Links a streaming video to the media section"""
    return await BetaDocsMediaService.update_media_video(beta_id, section_id, payload, user)
