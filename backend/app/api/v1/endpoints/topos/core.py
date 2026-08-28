from fastapi import APIRouter, Depends, status, Response, Request
from typing import List

from app.services.topos import ToposCoreService
from app.services.topos.likes import ToposLikesService
from app.services.topos.comments import ToposCommentsService
from app.schemas.topos import (
    TopoCreate, SectionInsert, SectionDelete, SectionReorder,
    TopoSetName, TopoItem, TopoOut
)
from app.schemas.comments import TopoCommentOut, CommentCreate
from app.models.users import UserDocument
from app.schemas.utils import Limit, Page
from .deps import current_active_verified_user, current_active_user_optional, current_active_user

router = APIRouter()

@router.get("/crag/{crag_id}", response_model=List[TopoOut])
async def get_crag_topos(crag_id: str, page: Page = 1, limit: Limit = 20, user = Depends(current_active_user_optional)):
    """Fetch topos by crag id."""
    return await ToposCoreService.get_crag_topos(crag_id, user, page=page, limit=limit)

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

@router.delete("/{topo_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_topo(topo_id: str, user = Depends(current_active_verified_user)):
    """Delete a topo document completely"""
    await ToposCoreService.delete_topo(topo_id, user)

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

@router.post("/{topo_id}/comments", response_model=TopoCommentOut, status_code=status.HTTP_201_CREATED)
async def create_topo_comment(request: Request, topo_id: str, payload: CommentCreate, user = Depends(current_active_verified_user)):
    """Post a comment (or reply) on a topo"""
    return await ToposCommentsService.create_comment(topo_id, payload, user)

@router.get("/{topo_id}/comments", response_model=List[TopoCommentOut])
async def get_topo_comments(topo_id: str, user = Depends(current_active_user_optional)):
    """Fetch all comments for a topo (flat list; client builds the reply tree)"""
    return await ToposCommentsService.list_comments(topo_id)

@router.delete("/{topo_id}/comments/{comment_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_topo_comment(topo_id: str, comment_id: str, user = Depends(current_active_verified_user)):
    """Soft-delete a comment (author or superuser only)"""
    await ToposCommentsService.delete_comment(topo_id, comment_id, user)
    return Response(status_code=status.HTTP_204_NO_CONTENT)

@router.post("/{topo_id}/like", status_code=status.HTTP_204_NO_CONTENT)
async def like_topo(topo_id: str, user: UserDocument = Depends(current_active_verified_user)):
    """Like a topo"""
    await ToposLikesService.like_topo(topo_id, user)
    return Response(status_code=status.HTTP_204_NO_CONTENT)

@router.delete("/{topo_id}/like", status_code=status.HTTP_204_NO_CONTENT)
async def unlike_topo(topo_id: str, user: UserDocument = Depends(current_active_verified_user)):
    """Unlike a topo"""
    await ToposLikesService.unlike_topo(topo_id, user)
    return Response(status_code=status.HTTP_204_NO_CONTENT)

@router.get("/my/liked", response_model=List[TopoOut])
async def get_my_liked_topos(page: Page = 1, limit: Limit = 20, user: UserDocument = Depends(current_active_user)):
    """Fetch topos liked by the logged in user"""
    return await ToposLikesService.get_user_liked_topos(user, page, limit)

@router.get("/my/topos", response_model=List[TopoOut])
async def get_my_topos(page: Page = 1, limit: Limit = 20, user: UserDocument = Depends(current_active_user)):
    """Fetch topos created by the logged in user"""
    return await ToposCoreService.get_my_topos(user, page, limit)

@router.get("/user/{user_id}", response_model=List[TopoOut])
async def get_user_topos(user_id: str, page: Page = 1, limit: Limit = 20, user: UserDocument = Depends(current_active_user_optional)):
    """Fetch topos created by a specific user"""
    return await ToposCoreService.get_user_topos(user_id, user, page, limit)
