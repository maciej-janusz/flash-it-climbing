from fastapi import APIRouter, Depends, status, Response
from typing import List

from app.services.topos import ToposCoreService
from app.schemas.topos import (
    TopoCreate, SectionInsert, SectionDelete, SectionReorder, 
    TopoSetName, TopoItem, TopoOut
)
from .deps import current_active_verified_user, current_active_user_optional

router = APIRouter()

@router.get("/crag/{crag_id}", response_model=List[TopoOut])
async def get_crag_topos(crag_id: str, user = Depends(current_active_user_optional)):
    """Get all topos for a crag"""
    return await ToposCoreService.get_crag_topos(crag_id, user)

@router.get("/{topo_id}", response_model=TopoOut)
async def get_topo(topo_id: str, user = Depends(current_active_user_optional)):
    """Get a specific topo by ID"""
    return await ToposCoreService.get_topo(topo_id, user)

@router.post("/topo", response_model=TopoOut, status_code=status.HTTP_201_CREATED)
async def create_topo(payload: TopoCreate, user = Depends(current_active_verified_user)):
    """Create a new empty topo for a crag"""
    return await ToposCoreService.create_topo(payload, user)

@router.put("/{topo_id}/name", status_code=status.HTTP_204_NO_CONTENT)
async def update_topo_name(topo_id: str, payload: TopoSetName, user = Depends(current_active_verified_user)):
    """Update topo name"""
    await ToposCoreService.update_name(topo_id, payload, user)
    return Response(status_code=status.HTTP_204_NO_CONTENT)

@router.post("/{topo_id}/section", response_model=TopoItem)
async def insert_section(topo_id: str, payload: SectionInsert, user = Depends(current_active_verified_user)):
    """Insert a new section (Text, Media, Scheme) into the topo"""
    return await ToposCoreService.insert_section(topo_id, payload, user)

@router.delete("/{topo_id}/section", status_code=status.HTTP_204_NO_CONTENT)
async def delete_section(topo_id: str, payload: SectionDelete, user = Depends(current_active_verified_user)):
    """Delete a section from the topo"""
    await ToposCoreService.delete_section(topo_id, payload, user)
    return Response(status_code=status.HTTP_204_NO_CONTENT)

@router.put("/{topo_id}/section/reorder", status_code=status.HTTP_204_NO_CONTENT)
async def reorder_section(topo_id: str, payload: SectionReorder, user = Depends(current_active_verified_user)):
    """Reorder a section within the topo"""
    await ToposCoreService.reorder_section(topo_id, payload, user)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
