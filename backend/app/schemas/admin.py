from pydantic import Field

from app.schemas.utils import BasicModel


class AdminNotificationRequest(BasicModel):
    subject: str = Field(min_length=1, max_length=200)
    body_html: str = Field(min_length=1, max_length=20000)


class AdminNotificationResult(BasicModel):
    recipients: int
