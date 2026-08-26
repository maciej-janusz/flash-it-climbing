from typing import List, Optional

from beanie import PydanticObjectId
from fastapi import APIRouter, Depends, Request

from app.auth.auth_config import fastapi_users
from app.models.moderation import ReportStatus
from app.models.users import UserDocument
from app.schemas.moderation import ReportCreate, ReportOut, ReportResolve
from app.schemas.utils import Limit, Page, PyObjectId
from app.services.moderation import ModerationService

router = APIRouter(tags=["Moderation"])

current_active_verified_user = fastapi_users.current_user(active=True, verified=True)
current_superuser = fastapi_users.current_user(active=True, verified=True, superuser=True)


@router.post("/reports", response_model=ReportOut, status_code=201)
async def create_report(
    request: Request,
    payload: ReportCreate,
    user: UserDocument = Depends(current_active_verified_user),
):
    return await ModerationService.create_report(
        reporter_id=user.id,
        target_type=payload.target_type,
        target_id=payload.target_id,
        reason=payload.reason,
        description=payload.description,
    )


@router.get("/reports", response_model=List[ReportOut])
async def list_reports(
    report_status: Optional[ReportStatus] = None,
    page: Page = 1,
    limit: Limit = 20,
    user: UserDocument = Depends(current_superuser),
):
    return await ModerationService.list_reports(report_status, page, limit)


@router.post("/reports/{report_id}/resolve", response_model=ReportOut)
async def resolve_report(
    report_id: PyObjectId,
    payload: ReportResolve,
    user: UserDocument = Depends(current_superuser),
):
    return await ModerationService.resolve_report(report_id, user.id, payload.action)


@router.post("/reports/{report_id}/dismiss", response_model=ReportOut)
async def dismiss_report(
    report_id: PyObjectId,
    user: UserDocument = Depends(current_superuser),
):
    return await ModerationService.dismiss_report(report_id, user.id)
