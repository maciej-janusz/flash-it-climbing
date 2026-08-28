from fastapi import APIRouter, Depends, HTTPException, Query, status
from typing import List, Optional
from datetime import datetime
from beanie import PydanticObjectId
from app.auth.auth_router import current_active_user
from app.models.users import UserDocument
from app.schemas.chat import ConversationOut, ConversationCreate, MessageOut
from app.schemas.utils import Limit, PyObjectId
from app.services.chat_service import ChatService

router = APIRouter()

@router.get("/unread-count")
async def get_unread_count(user: UserDocument = Depends(current_active_user)):
    count = await ChatService.get_unread_count(user.id)
    return {"count": count}

@router.get("/conversations", response_model=List[ConversationOut])
async def get_user_conversations(
    user: UserDocument = Depends(current_active_user)
):
    return await ChatService.get_user_conversations(user.id)

@router.get("/conversations/{conversation_id}", response_model=ConversationOut)
async def get_conversation(
    conversation_id: PyObjectId,
    user: UserDocument = Depends(current_active_user)
):
    return await ChatService.get_conversation(conversation_id, user.id)


@router.post("/conversations", response_model=ConversationOut)
async def create_conversation(
    data: ConversationCreate,
    user: UserDocument = Depends(current_active_user)
):
    return await ChatService.get_or_create_conversation(user.id, data.participant_id)

@router.get("/conversations/{conversation_id}/messages", response_model=List[MessageOut])
async def get_conversation_messages(
    conversation_id: PyObjectId,
    before: Optional[datetime] = Query(None, description="Return messages older than this timestamp"),
    limit: Limit = 50,
    user: UserDocument = Depends(current_active_user)
):
    return await ChatService.get_conversation_messages(conversation_id, user.id, limit, before)

@router.delete("/messages/{message_id}", response_model=MessageOut)
async def delete_message(
    message_id: PyObjectId,
    user: UserDocument = Depends(current_active_user)
):
    return await ChatService.soft_delete_message(message_id, user)

