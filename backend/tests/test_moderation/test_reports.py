import pytest
from beanie import PydanticObjectId
from httpx import AsyncClient

from app.models.betadocs import BetaDocument
from app.models.chat import Message
from app.models.comments import BetaComment


@pytest.mark.asyncio
async def test_create_report_beta(auth_client: AsyncClient, other_user):
    beta = await BetaDocument(
        name="Sketchy beta",
        items=[],
        route_id=PydanticObjectId(),
        author_id=other_user.id,
        author_name=other_user.full_name,
    ).insert()

    res = await auth_client.post(
        "/v1/moderation/reports",
        json={"target_type": "beta", "target_id": str(beta.id), "reason": "spam"},
    )
    assert res.status_code == 201
    data = res.json()
    assert data["status"] == "pending"
    assert data["content_snapshot"]["title"] == "Sketchy beta"
    assert data["content_snapshot"]["author_id"] == str(other_user.id)


@pytest.mark.asyncio
async def test_create_report_beta_comment(auth_client: AsyncClient, other_user):
    beta = await BetaDocument(
        name="Sketchy beta",
        items=[],
        route_id=PydanticObjectId(),
        author_id=other_user.id,
        author_name=other_user.full_name,
    ).insert()
    comment = await BetaComment(
        beta_id=beta.id,
        author_id=other_user.id,
        author_name=other_user.full_name,
        content="spammy comment",
    ).insert()

    res = await auth_client.post(
        "/v1/moderation/reports",
        json={"target_type": "beta_comment", "target_id": str(comment.id), "reason": "spam"},
    )
    assert res.status_code == 201
    data = res.json()
    assert data["content_snapshot"]["title"] == "spammy comment"
    assert data["content_snapshot"]["author_id"] == str(other_user.id)


@pytest.mark.asyncio
async def test_create_report_missing_target_404(auth_client: AsyncClient):
    res = await auth_client.post(
        "/v1/moderation/reports",
        json={"target_type": "beta", "target_id": str(PydanticObjectId()), "reason": "spam"},
    )
    assert res.status_code == 404


@pytest.mark.asyncio
async def test_create_report_unauthenticated_rejected(client: AsyncClient):
    res = await client.post(
        "/v1/moderation/reports",
        json={"target_type": "user", "target_id": str(PydanticObjectId()), "reason": "spam"},
    )
    assert res.status_code == 401


@pytest.mark.asyncio
async def test_list_reports_requires_superuser(auth_client: AsyncClient):
    res = await auth_client.get("/v1/moderation/reports")
    assert res.status_code == 403


@pytest.mark.asyncio
async def test_moderator_can_list_resolve_and_dismiss(
    auth_client: AsyncClient, superuser_client: AsyncClient, test_user, other_user
):
    conv_res = await auth_client.post(
        "/v1/chat/conversations", json={"participant_id": str(other_user.id)}
    )
    conversation_id = conv_res.json()["id"]

    message = await Message(
        conversation_id=PydanticObjectId(conversation_id),
        sender_id=other_user.id,
        content="spam spam spam",
    ).insert()

    report_res = await auth_client.post(
        "/v1/moderation/reports",
        json={
            "target_type": "chat_message",
            "target_id": str(message.id),
            "reason": "spam",
            "description": "keeps sending spam links",
        },
    )
    assert report_res.status_code == 201
    report_id = report_res.json()["id"]

    list_res = await superuser_client.get("/v1/moderation/reports?report_status=pending")
    assert list_res.status_code == 200
    assert any(r["id"] == report_id for r in list_res.json())

    resolve_res = await superuser_client.post(
        f"/v1/moderation/reports/{report_id}/resolve",
        json={"action": "content_deleted"},
    )
    assert resolve_res.status_code == 200
    assert resolve_res.json()["status"] == "resolved"
    assert resolve_res.json()["resolution_action"] == "content_deleted"

    # A second, unrelated report gets dismissed
    report_res_2 = await auth_client.post(
        "/v1/moderation/reports",
        json={"target_type": "user", "target_id": str(other_user.id), "reason": "other"},
    )
    report_id_2 = report_res_2.json()["id"]

    dismiss_res = await superuser_client.post(f"/v1/moderation/reports/{report_id_2}/dismiss")
    assert dismiss_res.status_code == 200
    assert dismiss_res.json()["status"] == "dismissed"
