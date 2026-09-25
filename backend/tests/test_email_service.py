import pytest

from app.services.email import EmailService

pytestmark = pytest.mark.asyncio


async def test_send_bulk_notification_continues_after_single_failure(monkeypatch):
    sent_to = []

    def fake_send(params):
        if params["to"] == ["bad@example.com"]:
            raise Exception("Resend rejected this address")
        sent_to.append(params["to"][0])
        return {"id": "fake"}

    monkeypatch.setattr("resend.Emails.send", fake_send)

    await EmailService.send_bulk_notification(
        subject="Hello",
        body_html="<p>Hi</p>",
        recipients=["good1@example.com", "bad@example.com", "good2@example.com"],
    )

    assert sent_to == ["good1@example.com", "good2@example.com"]
