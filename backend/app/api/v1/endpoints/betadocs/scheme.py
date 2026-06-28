from typing import Optional
from fastapi import APIRouter, Depends, status, Response, File, UploadFile
from app.services.betadocs import BetaDocsSchemeService
from app.schemas.betadocs import AddHold, UpdateHold, SchemeUpdateResponse, CanvasUpdateResponse, UpdateAllHolds
from .deps import current_active_verified_user

router = APIRouter()

@router.put("/{beta_id}/section/{section_id}/image", response_model=SchemeUpdateResponse)
async def update_scheme_image(beta_id: str, section_id: int, file: UploadFile = File(...), user = Depends(current_active_verified_user)):
    """Uploads and updates scheme background image, width, and height"""
    return await BetaDocsSchemeService.update_scheme_image(beta_id, section_id, file, user)

@router.put("/{beta_id}/section/{section_id}/canvas", response_model=CanvasUpdateResponse)
async def update_scheme_canvas(beta_id: str, section_id: int, file: Optional[UploadFile] = File(None), user = Depends(current_active_verified_user)):
    """Updates canvas URL for a route scheme"""
    return await BetaDocsSchemeService.update_scheme_canvas(beta_id, section_id, file, user)

@router.post("/{beta_id}/section/{section_id}/hold", status_code=status.HTTP_204_NO_CONTENT)
async def add_hold(beta_id: str, section_id: int, payload: AddHold, user = Depends(current_active_verified_user)):
    """Adds a hold to a route scheme"""
    await BetaDocsSchemeService.add_hold(beta_id, section_id, payload, user)
    return Response(status_code=status.HTTP_204_NO_CONTENT)

@router.delete("/{beta_id}/section/{section_id}/hold/{hold_index}", status_code=status.HTTP_204_NO_CONTENT)
async def remove_hold(beta_id: str, section_id: int, hold_index: int, user = Depends(current_active_verified_user)):
    """Removes a hold from a route scheme"""
    await BetaDocsSchemeService.remove_hold(beta_id, section_id, hold_index, user)
    return Response(status_code=status.HTTP_204_NO_CONTENT)

@router.put("/{beta_id}/section/{section_id}/hold/{hold_index}", status_code=status.HTTP_204_NO_CONTENT)
async def update_hold(beta_id: str, section_id: int, hold_index: int, payload: UpdateHold, user = Depends(current_active_verified_user)):
    """Updates a hold in a route scheme"""
    await BetaDocsSchemeService.update_hold(beta_id, section_id, hold_index, payload, user)
    return Response(status_code=status.HTTP_204_NO_CONTENT)

@router.put("/{beta_id}/section/{section_id}/holds", status_code=status.HTTP_204_NO_CONTENT)
async def update_all_holds(beta_id: str, section_id: int, payload: UpdateAllHolds, user = Depends(current_active_verified_user)):
    """Updates all holds in a route scheme"""
    await BetaDocsSchemeService.update_all_holds(beta_id, section_id, payload, user)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
