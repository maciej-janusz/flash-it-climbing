import pytest
from httpx import AsyncClient
from unittest.mock import AsyncMock
from app.models.users import UserDocument


@pytest.mark.asyncio
async def test_forgot_and_reset_password_flow(client: AsyncClient, db, monkeypatch):
    user = UserDocument(
        email="resetme@example.com",
        hashed_password="$2b$12$notarealhashnotarealhash",
        is_active=True,
        is_verified=True,
        full_name="Reset Me",
    )
    await user.insert()

    sent = {}

    async def fake_send(email, token, frontend_url):
        sent["email"] = email
        sent["token"] = token

    monkeypatch.setattr(
        "app.auth.user_manager.EmailService.send_reset_password_email",
        fake_send,
    )

    forgot_res = await client.post(
        "/auth/forgot-password", json={"email": "resetme@example.com"}
    )
    assert forgot_res.status_code == 202
    assert sent["email"] == "resetme@example.com"
    assert sent["token"]

    reset_res = await client.post(
        "/auth/reset-password",
        json={"token": sent["token"], "password": "NewPassword1"},
    )
    assert reset_res.status_code == 200

    login_res = await client.post(
        "/auth/jwt/login",
        data={"username": "resetme@example.com", "password": "NewPassword1"},
    )
    assert login_res.status_code == 204


@pytest.mark.asyncio
async def test_reset_password_rejects_weak_password(client: AsyncClient, db, monkeypatch):
    user = UserDocument(
        email="weakpass@example.com",
        hashed_password="$2b$12$notarealhashnotarealhash",
        is_active=True,
        is_verified=True,
        full_name="Weak Pass",
    )
    await user.insert()

    sent = {}

    async def fake_send(email, token, frontend_url):
        sent["token"] = token

    monkeypatch.setattr(
        "app.auth.user_manager.EmailService.send_reset_password_email",
        fake_send,
    )

    await client.post("/auth/forgot-password", json={"email": "weakpass@example.com"})

    reset_res = await client.post(
        "/auth/reset-password",
        json={"token": sent["token"], "password": "weak"},
    )
    assert reset_res.status_code == 400


@pytest.mark.asyncio
async def test_forgot_password_unknown_email_returns_202(client: AsyncClient, db):
    res = await client.post("/auth/forgot-password", json={"email": "nobody@example.com"})
    assert res.status_code == 202
