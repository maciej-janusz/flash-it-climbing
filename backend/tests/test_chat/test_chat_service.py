import pytest
from datetime import timedelta
from app.services.chat_service import ChatService
from app.models.chat import Conversation, Message
from fastapi import HTTPException

@pytest.mark.asyncio
async def test_get_or_create_conversation(test_user, other_user):
    # First time, should create new
    conv = await ChatService.get_or_create_conversation(test_user.id, other_user.id)
    assert conv is not None
    assert conv.id is not None
    assert len(conv.participants) == 2
    
    # Second time, should return existing
    conv_2 = await ChatService.get_or_create_conversation(other_user.id, test_user.id)
    assert conv_2.id == conv.id

@pytest.mark.asyncio
async def test_cannot_create_with_self(test_user):
    with pytest.raises(HTTPException) as exc_info:
        await ChatService.get_or_create_conversation(test_user.id, test_user.id)
    assert exc_info.value.status_code == 400

@pytest.mark.asyncio
async def test_save_and_get_messages(test_user, other_user):
    conv = await ChatService.get_or_create_conversation(test_user.id, other_user.id)
    
    # Send a message
    msg = await ChatService.save_message(conv.id, test_user.id, "Hello!")
    assert msg.content == "Hello!"
    assert msg.sender_id == test_user.id
    
    # Check conversation preview updated
    updated_conv = await Conversation.get(conv.id)
    assert updated_conv.last_message_preview == "Hello!"
    
    # Fetch messages
    messages = await ChatService.get_conversation_messages(conv.id, test_user.id)
    assert len(messages) == 1
    assert messages[0].content == "Hello!"

@pytest.mark.asyncio
async def test_get_conversation_messages_before_cursor(test_user, other_user):
    conv = await ChatService.get_or_create_conversation(test_user.id, other_user.id)

    first = await ChatService.save_message(conv.id, test_user.id, "First")
    second = await ChatService.save_message(conv.id, test_user.id, "Second")
    # Two saves in the same test tick can land on the same timestamp, which makes
    # "-created_at" order ambiguous — force them apart so the assertions below are
    # deterministic regardless of how fast the two saves actually ran.
    second.created_at = first.created_at + timedelta(seconds=1)
    await second.save()

    # No cursor: newest first, everything.
    all_messages = await ChatService.get_conversation_messages(conv.id, test_user.id)
    assert [m.content for m in all_messages] == ["Second", "First"]

    # Cursor anchored at "Second"'s timestamp: only strictly older messages come back,
    # same as the "load older" flow anchoring on the oldest message already loaded.
    older = await ChatService.get_conversation_messages(conv.id, test_user.id, before=second.created_at)
    assert [m.content for m in older] == ["First"]

@pytest.mark.asyncio
async def test_soft_delete_message(test_user, other_user):
    conv = await ChatService.get_or_create_conversation(test_user.id, other_user.id)
    msg = await ChatService.save_message(conv.id, test_user.id, "To delete")
    
    # Other user cannot delete
    with pytest.raises(HTTPException) as exc_info:
        await ChatService.soft_delete_message(msg.id, other_user)
    assert exc_info.value.status_code == 403

    # Owner can delete
    deleted_msg = await ChatService.soft_delete_message(msg.id, test_user)
    assert deleted_msg.is_deleted is True

@pytest.mark.asyncio
async def test_soft_delete_message_superuser_bypass(test_user, other_user):
    conv = await ChatService.get_or_create_conversation(test_user.id, other_user.id)
    msg = await ChatService.save_message(conv.id, test_user.id, "To moderate")

    other_user.is_superuser = True
    deleted_msg = await ChatService.soft_delete_message(msg.id, other_user)
    assert deleted_msg.is_deleted is True
    
@pytest.mark.asyncio
async def test_mark_messages_as_read(test_user, other_user):
    conv = await ChatService.get_or_create_conversation(test_user.id, other_user.id)
    msg = await ChatService.save_message(conv.id, test_user.id, "Unread message")
    
    assert msg.is_read is False
    
    # Test user reading their own message shouldn't mark it
    await ChatService.mark_messages_as_read(conv.id, test_user.id)
    check_msg = await Message.get(msg.id)
    assert check_msg.is_read is False
    
    # Other user reading should mark it
    await ChatService.mark_messages_as_read(conv.id, other_user.id)
    check_msg = await Message.get(msg.id)
    assert check_msg.is_read is True
