from app.core.time import utcnow
from typing import Optional

from beanie import PydanticObjectId
from fastapi import HTTPException, status

from app.models.betadocs import BetaDocument
from app.models.chat import Message
from app.models.comments import BetaComment, TopoComment
from app.models.moderation import (
    ReportDocument,
    ReportReason,
    ReportResolutionAction,
    ReportStatus,
    ReportTargetType,
)
from app.models.routebase import CragDocument, RouteDocument
from app.models.topos import TopoDocument
from app.models.users import UserDocument


async def _build_snapshot(target_type: ReportTargetType, target_id: PydanticObjectId) -> dict:
    if target_type == ReportTargetType.BETA:
        doc = await BetaDocument.get(target_id)
        if not doc:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Beta not found")
        return {
            "title": doc.name,
            "thumbnail_url": doc.thumbnail_url,
            "author_id": str(doc.author_id),
            "author_name": doc.author_name,
        }

    if target_type == ReportTargetType.TOPO:
        doc = await TopoDocument.get(target_id)
        if not doc:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Topo not found")
        return {
            "title": doc.name,
            "thumbnail_url": doc.thumbnail_url,
            "author_id": str(doc.author_id),
            "author_name": doc.author_name,
        }

    if target_type == ReportTargetType.ROUTE:
        doc = await RouteDocument.get(target_id)
        if not doc:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Route not found")
        return {
            "title": f"{doc.name} ({doc.grade})",
            "author_id": str(doc.author_id) if doc.author_id else None,
            "crag_id": str(doc.crag_id),
        }

    if target_type == ReportTargetType.CRAG:
        doc = await CragDocument.get(target_id)
        if not doc:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Crag not found")
        return {
            "title": f"{doc.name}, {doc.area}",
            "author_id": str(doc.author_id) if doc.author_id else None,
        }

    if target_type == ReportTargetType.CHAT_MESSAGE:
        doc = await Message.get(target_id)
        if not doc:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Message not found")
        return {
            "title": doc.content[:200],
            "author_id": str(doc.sender_id),
            "conversation_id": str(doc.conversation_id),
        }

    if target_type == ReportTargetType.BETA_COMMENT:
        doc = await BetaComment.get(target_id)
        if not doc:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Comment not found")
        return {
            "title": doc.content[:200],
            "author_id": str(doc.author_id),
            "author_name": doc.author_name,
        }

    if target_type == ReportTargetType.TOPO_COMMENT:
        doc = await TopoComment.get(target_id)
        if not doc:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Comment not found")
        return {
            "title": doc.content[:200],
            "author_id": str(doc.author_id),
            "author_name": doc.author_name,
        }

    if target_type == ReportTargetType.USER:
        doc = await UserDocument.get(target_id)
        if not doc:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
        return {
            "title": doc.full_name,
            "thumbnail_url": doc.picture,
            "author_id": str(doc.id),
            "author_name": doc.full_name,
        }

    raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Unsupported target type")


class ModerationService:
    @staticmethod
    async def create_report(
        reporter_id: PydanticObjectId,
        target_type: ReportTargetType,
        target_id: PydanticObjectId,
        reason: ReportReason,
        description: Optional[str],
    ) -> ReportDocument:
        snapshot = await _build_snapshot(target_type, target_id)
        report = ReportDocument(
            reporter_id=reporter_id,
            target_type=target_type,
            target_id=target_id,
            reason=reason,
            description=description,
            content_snapshot=snapshot,
        )
        await report.insert()
        return report

    @staticmethod
    async def list_reports(
        status_filter: Optional[ReportStatus], page: int, limit: int
    ) -> list[ReportDocument]:
        query = ReportDocument.find(ReportDocument.status == status_filter) if status_filter else ReportDocument.find()
        skip = (page - 1) * limit
        return await query.sort("-created_at").skip(skip).limit(limit).to_list()

    @staticmethod
    async def resolve_report(
        report_id: PydanticObjectId, moderator_id: PydanticObjectId, action: ReportResolutionAction
    ) -> ReportDocument:
        report = await ReportDocument.get(report_id)
        if not report:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Report not found")

        report.status = ReportStatus.RESOLVED
        report.resolution_action = action
        report.resolved_by = moderator_id
        report.resolved_at = utcnow()
        await report.save()
        return report

    @staticmethod
    async def dismiss_report(report_id: PydanticObjectId, moderator_id: PydanticObjectId) -> ReportDocument:
        report = await ReportDocument.get(report_id)
        if not report:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Report not found")

        report.status = ReportStatus.DISMISSED
        report.resolved_by = moderator_id
        report.resolved_at = utcnow()
        await report.save()
        return report
