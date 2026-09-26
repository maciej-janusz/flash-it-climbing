from fastapi import APIRouter, Depends, status, Response
from app.services.topos import ToposTextService
from app.schemas.topos import UpdateText
from .deps import current_active_verified_user

router = APIRouter()

@router.put("/{topo_id}/section/{item_id}/text", status_code=status.HTTP_204_NO_CONTENT)
async def update_text(topo_id: str, item_id: str, payload: UpdateText, user = Depends(current_active_verified_user)):
    """Update description for a text section"""
    await ToposTextService.update_text(topo_id, item_id, payload, user)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
