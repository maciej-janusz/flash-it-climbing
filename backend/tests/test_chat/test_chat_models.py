import pytest
from app.models.chat import Conversation, Message

@pytest.mark.asyncio
async def test_create_conversation(test_user, other_user):
    conversation = Conversation(participants=[test_user.id, other_user.id])
    await conversation.insert()
    
    assert conversation.id is not None
    assert len(conversation.participants) == 2
    
    # Query back
    saved_conv = await Conversation.get(conversation.id)
    assert saved_conv is not None
    # Verify links
    participants_ids = saved_conv.participants
    assert test_user.id in participants_ids
    assert other_user.id in participants_ids

@pytest.mark.asyncio
async def test_create_message(test_user, other_user):
    conversation = Conversation(participants=[test_user.id, other_user.id])
    await conversation.insert()
    
    message = Message(
        conversation_id=conversation.id,
        sender_id=test_user.id,
        content="Hello world!"
    )
    await message.insert()
    
    assert message.id is not None
    assert message.content == "Hello world!"
    assert message.is_read is False
    assert message.is_deleted is False
    
    saved_msg = await Message.get(message.id)
    assert saved_msg.sender_id == test_user.id
    assert saved_msg.conversation_id == conversation.id
