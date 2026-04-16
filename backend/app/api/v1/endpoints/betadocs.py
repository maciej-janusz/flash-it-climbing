from fastapi import APIRouter, Depends
from typing import List, Optional

from app.services.betadocs import BetaDocsService
from app.schemas.betadocs import BetaOut, BetaCreate, BaseBetaInsert
from app.auth.auth_config import fastapi_users

router = APIRouter(prefix="/v1/betadocs", tags=["Betas"])

@router.get("/beta/{beta_id}", response_model=BetaOut)
async def get_beta(beta_id: str):
    """Fetch beta"""
    return await BetaDocsService.get_beta(beta_id)

current_active_user = fastapi_users.current_user(active=True)

@router.post("/beta", response_model=BetaOut)
async def create_beta(payload: BetaCreate, user = Depends(current_active_user)):
    """Creates empty beta"""
    return await BetaDocsService.create_beta(payload, user)

@router.post("/section/{beta_id}", response_model=dict)
async def insert_section(beta_id: str, payload: BaseBetaInsert, user = Depends(current_active_user)):
    """Adds section to the document"""
    await BetaDocsService.insert_section(beta_id, payload, user)
    return {"status": "ok"}


# @router.delete("section/{beta_id}")
# async def delete_section(beta_id: str, payload: BetaUpdate, user = Depends(current_active_user)):
#     """Removes section to the document"""
#     await BetaDocsService.delete_section(beta_id, payload, user)
#     return {"status": "ok"}

