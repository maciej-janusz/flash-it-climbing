from beanie import Document, PydanticObjectId
from pymongo import IndexModel, DESCENDING
from pydantic import Field
from datetime import datetime
from app.core.time import utcnow
from typing import List, Optional

class Conversation(Document):
    participants: List[PydanticObjectId]
    created_at: datetime = Field(default_factory=utcnow)
    updated_at: datetime = Field(default_factory=utcnow)
    last_message_preview: Optional[str] = None
    participant_details: Optional[List[dict]] = None
    unread_counts: dict[str, int] = Field(default_factory=dict)
    has_unread: bool = False
    unread_count: int = 0
    
    class Settings:
        name = "conversations"
        indexes = [
            "participants",
            "-updated_at"
        ]

class Message(Document):
    conversation_id: PydanticObjectId
    sender_id: PydanticObjectId
    content: str
    created_at: datetime = Field(default_factory=utcnow)
    is_read: bool = False
    is_deleted: bool = False
    
    class Settings:
        name = "messages"
        indexes = [
            IndexModel([("conversation_id", DESCENDING), ("created_at", DESCENDING)])
        ]
