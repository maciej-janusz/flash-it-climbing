from fastapi import APIRouter, Depends, status, Response, File, UploadFile
from app.services.topos import ToposSchemeService
from app.schemas.topos import SchemeUpdateResponse, TopoLinesUpdate, TopoItem, TopoRouteMetadata
from .deps import current_active_verified_user

router = APIRouter()

@router.put("/{topo_id}/section/{item_id}/scheme-image", response_model=SchemeUpdateResponse)
async def update_scheme_image(topo_id: str, item_id: str, file: UploadFile = File(...), user = Depends(current_active_verified_user)):
    """Upload and set the background image for a scheme section"""
    return await ToposSchemeService.update_scheme_image(topo_id, item_id, file, user)

@router.put("/{topo_id}/section/{item_id}/lines", response_model=TopoItem)
async def update_scheme_lines(topo_id: str, item_id: str, payload: TopoLinesUpdate, user = Depends(current_active_verified_user)):
    """Update all drawn vector lines and their route assignments for a scheme"""
    return await ToposSchemeService.update_scheme_lines(topo_id, item_id, payload.lines, user)

@router.put("/{topo_id}/section/{item_id}/line/{line_id}/metadata", status_code=status.HTTP_204_NO_CONTENT)
async def update_scheme_line_metadata(topo_id: str, item_id: str, line_id: str, payload: TopoRouteMetadata, user = Depends(current_active_verified_user)):
    """Update the metadata (length, style, safety) for a specific line"""
    await ToposSchemeService.update_scheme_line_metadata(topo_id, item_id, line_id, payload.model_dump(), user)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
