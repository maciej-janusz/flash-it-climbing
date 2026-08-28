from datetime import datetime
from app.core.time import utcnow
from enum import Enum
from typing import Optional

from beanie import Document, PydanticObjectId
from pydantic import Field


class ReportTargetType(str, Enum):
    BETA = "beta"
    TOPO = "topo"
    ROUTE = "route"
    CRAG = "crag"
    CHAT_MESSAGE = "chat_message"
    USER = "user"
    BETA_COMMENT = "beta_comment"
    TOPO_COMMENT = "topo_comment"


class ReportReason(str, Enum):
    SPAM = "spam"
    INAPPROPRIATE = "inappropriate"
    HARASSMENT = "harassment"
    MISINFORMATION = "misinformation"
    OTHER = "other"


class ReportStatus(str, Enum):
    PENDING = "pending"
    RESOLVED = "resolved"
    DISMISSED = "dismissed"


class ReportResolutionAction(str, Enum):
    CONTENT_DELETED = "content_deleted"
    USER_SUSPENDED = "user_suspended"
    NO_ACTION = "no_action"


class ReportDocument(Document):
    reporter_id: PydanticObjectId
    target_type: ReportTargetType
    target_id: PydanticObjectId
    reason: ReportReason
    description: Optional[str] = Field(default=None, max_length=1000)
    status: ReportStatus = Field(default=ReportStatus.PENDING)
    content_snapshot: dict = Field(default_factory=dict)
    created_at: datetime = Field(default_factory=utcnow)
    resolved_at: Optional[datetime] = None
    resolved_by: Optional[PydanticObjectId] = None
    resolution_action: Optional[ReportResolutionAction] = None

    class Settings:
        name = "reports"
        indexes = [
            [("status", 1), ("created_at", -1)],
            [("target_type", 1), ("target_id", 1)],
        ]
