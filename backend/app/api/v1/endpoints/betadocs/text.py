from fastapi import APIRouter, Depends, status, Response
from app.services.betadocs import BetaDocsTextService
from app.schemas.betadocs import UpdateText
from .deps import current_active_verified_user

router = APIRouter()

@router.put("/{beta_id}/section/{item_id}/text", status_code=status.HTTP_204_NO_CONTENT)
async def update_text(beta_id: str, item_id: str, payload: UpdateText, user = Depends(current_active_verified_user)):
    """Edits text in a description item"""
    await BetaDocsTextService.update_text(beta_id, item_id, payload, user)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
