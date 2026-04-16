from fastapi import APIRouter, Depends, status, Response

from app.services.betadocs import BetaDocsService
from app.schemas.betadocs import BetaOut, BetaCreate, SectionInsert, SectionDelete, BetaSetName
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

@router.delete("/beta/{beta_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_beta(beta_id: str, user = Depends(current_active_user)):
    """Deletes beta by id"""
    await BetaDocsService.delete_beta(beta_id, user)
    return Response(status_code=status.HTTP_204_NO_CONTENT)

@router.put("/name/{beta_id}", status_code=status.HTTP_204_NO_CONTENT)
async def update_name(beta_id: str, payload: BetaSetName, user = Depends(current_active_user)):
    """Updates name of the beta"""
    await BetaDocsService.update_name(beta_id, payload, user)
    return Response(status_code=status.HTTP_204_NO_CONTENT)

@router.post("/section/{beta_id}", status_code=status.HTTP_204_NO_CONTENT)
async def insert_section(beta_id: str, payload: SectionInsert, user = Depends(current_active_user)):
    """Adds section to the document"""
    await BetaDocsService.insert_section(beta_id, payload, user)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.delete("/section/{beta_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_section(beta_id: str, payload: SectionDelete, user = Depends(current_active_user)):
    """Removes section to the document"""
    await BetaDocsService.delete_section(beta_id, payload, user)
    return Response(status_code =status.HTTP_204_NO_CONTENT)

