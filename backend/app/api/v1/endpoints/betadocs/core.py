from fastapi import APIRouter, Depends, status, Response, Request
from app.services.betadocs import BetaDocsCoreService
from app.services.betadocs.likes import BetaDocsLikesService
from app.services.betadocs.comments import BetaDocsCommentsService
from typing import List
from app.schemas.betadocs import BetaOut, BetaCreate, SectionInsert, SectionDelete, SectionReorder, BetaSetName, BetaItem
from app.schemas.comments import BetaCommentOut, CommentCreate
from .deps import current_active_user, current_active_user_optional, current_active_verified_user
from app.models.users import UserDocument
from app.schemas.utils import Limit, Page

router = APIRouter()

@router.get("/beta/{beta_id}", response_model=BetaOut)
async def get_beta(beta_id: str, user: UserDocument = Depends(current_active_user_optional)):
    """Fetch beta"""
    return await BetaDocsCoreService.get_beta(beta_id, user)

@router.post("/beta/{beta_id}/like", status_code=status.HTTP_204_NO_CONTENT)
async def like_beta(beta_id: str, user: UserDocument = Depends(current_active_verified_user)):
    """Like a beta"""
    await BetaDocsLikesService.like_beta(beta_id, user)
    return Response(status_code=status.HTTP_204_NO_CONTENT)

@router.delete("/beta/{beta_id}/like", status_code=status.HTTP_204_NO_CONTENT)
async def unlike_beta(beta_id: str, user: UserDocument = Depends(current_active_verified_user)):
    """Unlike a beta"""
    await BetaDocsLikesService.unlike_beta(beta_id, user)
    return Response(status_code=status.HTTP_204_NO_CONTENT)

@router.post("/beta/{beta_id}/comments", response_model=BetaCommentOut, status_code=status.HTTP_201_CREATED)
async def create_beta_comment(request: Request, beta_id: str, payload: CommentCreate, user: UserDocument = Depends(current_active_verified_user)):
    """Post a comment (or reply) on a beta"""
    return await BetaDocsCommentsService.create_comment(beta_id, payload, user)

@router.get("/beta/{beta_id}/comments", response_model=List[BetaCommentOut])
async def get_beta_comments(beta_id: str, user: UserDocument = Depends(current_active_user_optional)):
    """Fetch all comments for a beta (flat list; client builds the reply tree)"""
    return await BetaDocsCommentsService.list_comments(beta_id)

@router.delete("/beta/{beta_id}/comments/{comment_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_beta_comment(beta_id: str, comment_id: str, user: UserDocument = Depends(current_active_verified_user)):
    """Soft-delete a comment (author or superuser only)"""
    await BetaDocsCommentsService.delete_comment(beta_id, comment_id, user)
    return Response(status_code=status.HTTP_204_NO_CONTENT)

@router.post("/beta", response_model=BetaOut)
async def create_beta(payload: BetaCreate, user: UserDocument = Depends(current_active_verified_user)):
    """Creates empty beta"""
    return await BetaDocsCoreService.create_beta(payload, user)

@router.delete("/beta/{beta_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_beta(beta_id: str, user = Depends(current_active_verified_user)):
    """Deletes beta by id"""
    await BetaDocsCoreService.delete_beta(beta_id, user)
    return Response(status_code=status.HTTP_204_NO_CONTENT)

@router.put("/name/{beta_id}", status_code=status.HTTP_204_NO_CONTENT)
async def update_name(beta_id: str, payload: BetaSetName, user: UserDocument = Depends(current_active_verified_user)):
    """Updates name of the beta"""
    await BetaDocsCoreService.update_name(beta_id, payload, user)
    return Response(status_code=status.HTTP_204_NO_CONTENT)

@router.post("/section/{beta_id}", response_model=BetaItem)
async def insert_section(beta_id: str, payload: SectionInsert, user: UserDocument = Depends(current_active_verified_user)):
    """Adds section to the document"""
    return await BetaDocsCoreService.insert_section(beta_id, payload, user)

@router.delete("/section/{beta_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_section(beta_id: str, payload: SectionDelete, user: UserDocument = Depends(current_active_verified_user)):
    """Removes section to the document"""
    await BetaDocsCoreService.delete_section(beta_id, payload, user)
    return Response(status_code=status.HTTP_204_NO_CONTENT)

@router.put("/section/{beta_id}/reorder", status_code=status.HTTP_204_NO_CONTENT)
async def reorder_section(beta_id: str, payload: SectionReorder, user = Depends(current_active_verified_user)):
    """Changes the order of a section"""
    await BetaDocsCoreService.reorder_section(beta_id, payload, user)
    return Response(status_code=status.HTTP_204_NO_CONTENT)

@router.get("/route/{route_id}", response_model=List[BetaOut])
async def get_route_betas(route_id: str, page: Page = 1, limit: Limit = 20, user: UserDocument = Depends(current_active_user_optional)):
    """Fetch betas by route id."""
    return await BetaDocsCoreService.get_route_betas(route_id, user, page=page, limit=limit)

@router.get("/my/list", response_model=List[BetaOut])
async def get_my_betas(page: Page = 1, limit: Limit = 20, user: UserDocument = Depends(current_active_user)):
    """Fetch betas created by the logged in user"""
    return await BetaDocsCoreService.get_my_betas(user, page, limit)

@router.get("/my/liked", response_model=List[BetaOut])
async def get_my_liked_betas(page: Page = 1, limit: Limit = 20, user: UserDocument = Depends(current_active_user)):
    return await BetaDocsLikesService.get_user_liked_betas(user, page, limit)

@router.get("/user/{user_id}", response_model=List[BetaOut])
async def get_user_betas(user_id: str, page: Page = 1, limit: Limit = 20, user: UserDocument = Depends(current_active_user_optional)):
    """Fetch betas created by a specific user"""
    return await BetaDocsCoreService.get_user_betas(user_id, user, page, limit)
