from fastapi import APIRouter, Depends, status, Response, File, UploadFile
from app.services.topos import ToposMediaService
from app.schemas.topos import MediaImageUpdateResponse, MediaVideoUpdateRequest
from .deps import current_active_verified_user

router = APIRouter()

@router.put("/{topo_id}/section/{item_id}/media-image", response_model=MediaImageUpdateResponse)
async def update_media_image(topo_id: str, item_id: str, file: UploadFile = File(...), user = Depends(current_active_verified_user)):
    """Upload and set the image for a media section"""
    return await ToposMediaService.update_media_image(topo_id, item_id, file, user)

@router.put("/{topo_id}/section/{item_id}/media-video", status_code=status.HTTP_204_NO_CONTENT)
async def update_media_video(topo_id: str, item_id: str, payload: MediaVideoUpdateRequest, user = Depends(current_active_verified_user)):
    """Update video URL and fetch thumbnail for a media section"""
    await ToposMediaService.update_media_video(topo_id, item_id, payload, user)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
