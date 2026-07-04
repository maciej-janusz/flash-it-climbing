from pydantic import BaseModel, ConfigDict, Field
from datetime import datetime
from typing import List, Optional
from beanie import PydanticObjectId
from pydantic import model_validator

class MessageCreate(BaseModel):
    content: str
    recipient_id: PydanticObjectId

class MessageOut(BaseModel):
    id: PydanticObjectId
    conversation_id: PydanticObjectId
    sender_id: PydanticObjectId
    content: Optional[str] = None
    created_at: datetime
    is_read: bool
    is_deleted: bool
    
    model_config = ConfigDict(from_attributes=True)

    @model_validator(mode='after')
    def hide_deleted_content(self) -> 'MessageOut':
        if self.is_deleted:
            self.content = None
        return self

class ConversationCreate(BaseModel):
    participant_id: PydanticObjectId

class ParticipantDetails(BaseModel):
    id: str
    first_name: str
    last_name: str
    picture: Optional[str] = None

class ConversationOut(BaseModel):
    id: PydanticObjectId
    participants: List[PydanticObjectId]
    participant_details: List[ParticipantDetails] = Field(default_factory=list)
    updated_at: datetime
    last_message_preview: Optional[str] = None
    has_unread: bool = False
    unread_count: int = 0
    
    model_config = ConfigDict(from_attributes=True)
