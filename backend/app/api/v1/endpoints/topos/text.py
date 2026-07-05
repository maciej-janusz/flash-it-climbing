from fastapi import APIRouter, Depends, status, Response
from app.services.topos import ToposTextService
from app.schemas.topos import UpdateText
from .deps import current_active_verified_user

router = APIRouter()

@router.put("/{topo_id}/section/{section_index}/text", status_code=status.HTTP_204_NO_CONTENT)
async def update_text(topo_id: str, section_index: int, payload: UpdateText, user = Depends(current_active_verified_user)):
    """Update description for a text section"""
    await ToposTextService.update_text(topo_id, section_index, payload, user)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
