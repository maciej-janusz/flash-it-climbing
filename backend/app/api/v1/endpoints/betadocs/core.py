from fastapi import APIRouter, Depends, status, Response
from app.services.betadocs import BetaDocsCoreService
from typing import List
from app.schemas.betadocs import BetaOut, BetaCreate, SectionInsert, SectionDelete, SectionReorder, BetaSetName, BetaItem
from .deps import current_active_user

router = APIRouter()

@router.get("/beta/{beta_id}", response_model=BetaOut)
async def get_beta(beta_id: str):
    """Fetch beta"""
    return await BetaDocsCoreService.get_beta(beta_id)

@router.post("/beta", response_model=BetaOut)
async def create_beta(payload: BetaCreate, user = Depends(current_active_user)):
    """Creates empty beta"""
    return await BetaDocsCoreService.create_beta(payload, user)

@router.delete("/beta/{beta_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_beta(beta_id: str, user = Depends(current_active_user)):
    """Deletes beta by id"""
    await BetaDocsCoreService.delete_beta(beta_id, user)
    return Response(status_code=status.HTTP_204_NO_CONTENT)

@router.put("/name/{beta_id}", status_code=status.HTTP_204_NO_CONTENT)
async def update_name(beta_id: str, payload: BetaSetName, user = Depends(current_active_user)):
    """Updates name of the beta"""
    await BetaDocsCoreService.update_name(beta_id, payload, user)
    return Response(status_code=status.HTTP_204_NO_CONTENT)

@router.post("/section/{beta_id}", response_model=BetaItem)
async def insert_section(beta_id: str, payload: SectionInsert, user = Depends(current_active_user)):
    """Adds section to the document"""
    return await BetaDocsCoreService.insert_section(beta_id, payload, user)

@router.delete("/section/{beta_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_section(beta_id: str, payload: SectionDelete, user = Depends(current_active_user)):
    """Removes section to the document"""
    await BetaDocsCoreService.delete_section(beta_id, payload, user)
    return Response(status_code=status.HTTP_204_NO_CONTENT)

@router.put("/section/{beta_id}/reorder", status_code=status.HTTP_204_NO_CONTENT)
async def reorder_section(beta_id: str, payload: SectionReorder, user = Depends(current_active_user)):
    """Changes the order of a section"""
    await BetaDocsCoreService.reorder_section(beta_id, payload, user)
    return Response(status_code=status.HTTP_204_NO_CONTENT)

@router.get("/route/{route_id}", response_model=List[BetaOut])
async def get_route_betas(route_id: str):
    """Fetch betas by route id"""
    return await BetaDocsCoreService.get_route_betas(route_id)

@router.get("/my/list", response_model=List[BetaOut])
async def get_my_betas(page: int = 1, limit: int = 20, user = Depends(current_active_user)):
    """Fetch betas created by the logged in user"""
    return await BetaDocsCoreService.get_my_betas(user, page, limit)
