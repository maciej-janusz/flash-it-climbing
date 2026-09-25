from fastapi import APIRouter, BackgroundTasks, Depends, Request

from app.auth.auth_config import fastapi_users
from app.models.users import UserDocument
from app.schemas.admin import AdminNotificationRequest, AdminNotificationResult
from app.services.email import EmailService

router = APIRouter(tags=["Admin"])

current_superuser = fastapi_users.current_user(active=True, verified=True, superuser=True)


@router.post("/notifications/email", response_model=AdminNotificationResult)
async def send_notification_email(
    request: Request,
    payload: AdminNotificationRequest,
    background_tasks: BackgroundTasks,
    admin: UserDocument = Depends(current_superuser),
):
    recipients = await UserDocument.find(
        UserDocument.is_active == True,  # noqa: E712
        UserDocument.is_verified == True,  # noqa: E712
        UserDocument.deleted_at == None,  # noqa: E711
    ).to_list()
    emails = [user.email for user in recipients]

    background_tasks.add_task(
        EmailService.send_bulk_notification, payload.subject, payload.body_html, emails
    )

    return AdminNotificationResult(recipients=len(emails))
