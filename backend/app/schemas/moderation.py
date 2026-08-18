from datetime import datetime
from typing import Optional

from pydantic import Field

from app.models.moderation import (
    ReportReason,
    ReportResolutionAction,
    ReportStatus,
    ReportTargetType,
)
from app.schemas.utils import BasicModel, PyObjectId


class ReportCreate(BasicModel):
    target_type: ReportTargetType
    target_id: PyObjectId
    reason: ReportReason
    description: Optional[str] = Field(default=None, max_length=1000)


class ReportOut(BasicModel):
    id: PyObjectId
    reporter_id: PyObjectId
    target_type: ReportTargetType
    target_id: PyObjectId
    reason: ReportReason
    description: Optional[str] = None
    status: ReportStatus
    content_snapshot: dict
    created_at: datetime
    resolved_at: Optional[datetime] = None
    resolved_by: Optional[PyObjectId] = None
    resolution_action: Optional[ReportResolutionAction] = None


class ReportResolve(BasicModel):
    action: ReportResolutionAction
