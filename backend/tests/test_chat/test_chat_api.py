import pytest
from beanie import PydanticObjectId
from httpx import AsyncClient

from app.models.chat import Message


@pytest.mark.asyncio
async def test_delete_message_forbidden_for_other_user(auth_client: AsyncClient, other_user):
    message = await Message(
        conversation_id=PydanticObjectId(),
        sender_id=other_user.id,
        content="not yours to delete",
    ).insert()

    res = await auth_client.delete(f"/v1/chat/messages/{message.id}")
    assert res.status_code == 403


@pytest.mark.asyncio
async def test_delete_message_superuser_can_moderate(superuser_client: AsyncClient, other_user):
    message = await Message(
        conversation_id=PydanticObjectId(),
        sender_id=other_user.id,
        content="reported spam",
    ).insert()

    res = await superuser_client.delete(f"/v1/chat/messages/{message.id}")
    assert res.status_code == 200
    assert res.json()["is_deleted"] is True
