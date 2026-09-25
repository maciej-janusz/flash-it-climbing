import pytest
from httpx import AsyncClient

from app.core.time import utcnow
from app.models.users import UserDocument


@pytest.mark.asyncio
async def test_send_notification_unauthenticated_rejected(client: AsyncClient):
    res = await client.post(
        "/v1/admin/notifications/email",
        json={"subject": "Hello", "body_html": "<p>Hi</p>"},
    )
    assert res.status_code == 401


@pytest.mark.asyncio
async def test_send_notification_requires_superuser(auth_client: AsyncClient):
    res = await auth_client.post(
        "/v1/admin/notifications/email",
        json={"subject": "Hello", "body_html": "<p>Hi</p>"},
    )
    assert res.status_code == 403


@pytest.mark.asyncio
async def test_send_notification_only_targets_active_verified_users(
    superuser_client: AsyncClient, test_superuser, monkeypatch
):
    active_user = await UserDocument(
        email="active@example.com",
        hashed_password="hashedpassword123",
        is_active=True,
        is_verified=True,
        full_name="Active User",
    ).insert()
    await UserDocument(
        email="unverified@example.com",
        hashed_password="hashedpassword123",
        is_active=True,
        is_verified=False,
        full_name="Unverified User",
    ).insert()
    await UserDocument(
        email="inactive@example.com",
        hashed_password="hashedpassword123",
        is_active=False,
        is_verified=True,
        full_name="Inactive User",
    ).insert()
    await UserDocument(
        email="deleted@example.com",
        hashed_password="hashedpassword123",
        is_active=True,
        is_verified=True,
        full_name="Deleted User",
        deleted_at=utcnow(),
    ).insert()

    sent = {}

    async def fake_send_bulk_notification(subject, body_html, recipients):
        sent["subject"] = subject
        sent["body_html"] = body_html
        sent["recipients"] = recipients

    monkeypatch.setattr(
        "app.api.v1.endpoints.admin.EmailService.send_bulk_notification",
        fake_send_bulk_notification,
    )

    res = await superuser_client.post(
        "/v1/admin/notifications/email",
        json={"subject": "New feature!", "body_html": "<p>Check it out</p>"},
    )
    assert res.status_code == 200
    # superuser itself is also active+verified, so it's counted alongside active_user
    assert res.json()["recipients"] == 2
    assert sent["subject"] == "New feature!"
    assert set(sent["recipients"]) == {active_user.email, test_superuser.email}


@pytest.mark.asyncio
async def test_send_notification_rejects_empty_body(superuser_client: AsyncClient):
    res = await superuser_client.post(
        "/v1/admin/notifications/email",
        json={"subject": "Hello", "body_html": ""},
    )
    assert res.status_code == 422
