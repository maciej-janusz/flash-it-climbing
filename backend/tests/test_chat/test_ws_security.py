import pytest
from starlette.testclient import TestClient
from starlette.websockets import WebSocketDisconnect

from app.api.v1.endpoints.chat.ws import MessageRateLimiter, is_origin_allowed
from app.core.config import get_settings
from app.main import app


def test_origin_allowed_for_frontend_url():
    assert is_origin_allowed(get_settings().frontend_url)


def test_origin_rejected_for_foreign_site():
    assert not is_origin_allowed("https://evil.com")


def test_missing_origin_is_left_to_cookie_auth():
    assert is_origin_allowed(None)


@pytest.mark.asyncio
async def test_handshake_from_foreign_origin_is_refused():
    client = TestClient(app)
    with pytest.raises(WebSocketDisconnect):
        with client.websocket_connect("/v1/chat/ws", headers={"origin": "https://evil.com"}):
            pass


def test_rate_limiter_blocks_after_budget_is_spent():
    limiter = MessageRateLimiter(max_messages=3, window=60)
    assert [limiter.allow() for _ in range(5)] == [True, True, True, False, False]


def test_rate_limiter_recovers_after_window(monkeypatch):
    now = [100.0]
    monkeypatch.setattr("app.api.v1.endpoints.chat.ws.time.monotonic", lambda: now[0])
    limiter = MessageRateLimiter(max_messages=1, window=10)
    assert limiter.allow()
    assert not limiter.allow()
    now[0] += 11
    assert limiter.allow()
