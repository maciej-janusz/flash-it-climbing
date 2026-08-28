from typing import List, Optional
from datetime import datetime, timezone
from app.core.time import utcnow
from beanie import PydanticObjectId
from fastapi import HTTPException, status
from app.models.chat import Conversation, Message
from app.models.users import UserDocument
from app.schemas.utils import MAX_COMPLETE_SET

class ChatService:
    @staticmethod
    async def get_user_conversations(user_id: PydanticObjectId) -> List[Conversation]:
        user = await UserDocument.get(user_id)
        if not user:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
            
        # Not paginated: the sidebar shows the full thread list at once. Capped so one
        # account cannot turn this into an unbounded read.
        conversations = await Conversation.find(
            {"participants": user_id}
        ).sort("-updated_at").limit(MAX_COMPLETE_SET).to_list()

        all_participant_ids = list({p for conv in conversations for p in conv.participants})
        all_users = await UserDocument.find({"_id": {"$in": all_participant_ids}}).to_list()
        user_map = {u.id: u for u in all_users}

        for conv in conversations:
            conv.participant_details = [
                {
                    "id": str(user_map[p].id),
                    "full_name": user_map[p].full_name,
                    "picture": user_map[p].picture
                }
                for p in conv.participants
                if p in user_map
            ]
            unread_count = conv.unread_counts.get(str(user_id), 0)
            conv.unread_count = unread_count
            conv.has_unread = unread_count > 0

        return conversations

    @staticmethod
    async def get_unread_count(user_id: PydanticObjectId) -> int:
        pipeline = [
            {"$match": {"participants": user_id}},
            {"$project": {"count": {"$ifNull": [f"$unread_counts.{user_id}", 0]}}},
            {"$group": {"_id": None, "total": {"$sum": "$count"}}},
        ]
        result = await Conversation.aggregate(pipeline).to_list()
        return result[0]["total"] if result else 0

    @staticmethod
    async def get_conversation(conversation_id: PydanticObjectId, user_id: PydanticObjectId) -> Conversation:
        conv = await Conversation.get(conversation_id)
        if not conv:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found")
        
        if user_id not in conv.participants:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not a participant")
            
        users = await UserDocument.find({"_id": {"$in": conv.participants}}).to_list()
        conv.participant_details = [
            {
                "id": str(u.id),
                "full_name": u.full_name,
                "picture": u.picture
            }
            for u in users
        ]
        
        unread_count = conv.unread_counts.get(str(user_id), 0)
        conv.unread_count = unread_count
        conv.has_unread = unread_count > 0
        return conv

    @staticmethod
    async def get_or_create_conversation(user_id_1: PydanticObjectId, user_id_2: PydanticObjectId) -> Conversation:
        if user_id_1 == user_id_2:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST, 
                detail="Cannot create a conversation with yourself"
            )
            
        user_1 = await UserDocument.get(user_id_1)
        user_2 = await UserDocument.get(user_id_2)
        
        if not user_1 or not user_2:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
            
        conv = await Conversation.find_one({
            "participants": {"$size": 2, "$all": [user_id_1, user_id_2]}
        })
        
        if conv:
            pass
        else:
            conv = Conversation(
                participants=[user_1.id, user_2.id],
                unread_counts={str(user_1.id): 0, str(user_2.id): 0}
            )
            await conv.insert()
            
        conv.participant_details = [
            {
                "id": str(u.id),
                "full_name": u.full_name,
                "picture": u.picture
            }
            for u in [user_1, user_2]
        ]
        return conv

    @staticmethod
    async def get_conversation_messages(
        conversation_id: PydanticObjectId,
        user_id: PydanticObjectId,
        limit: int = 50,
        before: Optional[datetime] = None,
    ) -> List[Message]:
        conv = await Conversation.get(conversation_id)
        if not conv:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found")

        part_ids = conv.participants
        if user_id not in part_ids:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not a participant")

        query = {"conversation_id": conversation_id}
        if before is not None:
            # Cursor on created_at rather than skip: a skip offset drifts under
            # concurrent inserts (a message arriving mid-scroll shifts every later
            # page by one, re-delivering or silently dropping a message). The cursor
            # is anchored to a point in time instead, so it's immune to that.
            query["created_at"] = {"$lt": before}

        messages = await Message.find(query).sort("-created_at").limit(limit).to_list()

        return messages

    @staticmethod
    async def resolve_counterpart(
        conversation_id: PydanticObjectId, user_id: PydanticObjectId
    ) -> PydanticObjectId:
        """Return the other participant of a conversation the caller belongs to.

        Realtime events must be addressed from the conversation itself rather than from
        a client-supplied recipient id.
        """
        conv = await Conversation.get(conversation_id)
        if not conv:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found")

        if user_id not in conv.participants:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not a participant")

        others = [p for p in conv.participants if p != user_id]
        if not others:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Conversation has no counterpart")
        return others[0]

    @staticmethod
    async def save_message(
        conversation_id: PydanticObjectId, 
        sender_id: PydanticObjectId, 
        content: str
    ) -> Message:
        conv = await Conversation.get(conversation_id)
        if not conv:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found")
            
        if sender_id not in conv.participants:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not a participant")
            
        sender = await UserDocument.get(sender_id)
        if not sender:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
            
        msg = Message(
            conversation_id=conv.id,
            sender_id=sender.id,
            content=content
        )
        await msg.insert()
        
        for p in conv.participants:
            p_str = str(p)
            if p != sender_id:
                conv.unread_counts[p_str] = conv.unread_counts.get(p_str, 0) + 1

        conv.updated_at = utcnow()
        conv.last_message_preview = content[:50] + "..." if len(content) > 50 else content
        await conv.save()
        
        return msg

    @staticmethod
    async def mark_messages_as_read(conversation_id: PydanticObjectId, user_id: PydanticObjectId):
        conv = await Conversation.get(conversation_id)
        if not conv:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found")

        if user_id not in conv.participants:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not a participant")

        user_str = str(user_id)
        if conv.unread_counts.get(user_str, 0) > 0:
            conv.unread_counts[user_str] = 0
            await conv.save()

        await Message.find(
            Message.conversation_id == conversation_id,
            Message.sender_id != user_id,
            Message.is_read == False
        ).update({"$set": {Message.is_read: True}})

    @staticmethod
    async def soft_delete_message(message_id: PydanticObjectId, user: UserDocument) -> Message:
        msg = await Message.get(message_id)
        if not msg:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Message not found")

        if msg.sender_id != user.id and not getattr(user, "is_superuser", False):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Cannot delete someone else's message"
            )

        msg.is_deleted = True
        await msg.save()

        conv = await Conversation.get(msg.conversation_id)
        if conv:
            latest_visible = await Message.find(
                Message.conversation_id == msg.conversation_id,
                Message.is_deleted == False
            ).sort("-created_at").limit(1).to_list()

            if latest_visible:
                content = latest_visible[0].content or ""
                conv.last_message_preview = content[:50] + "..." if len(content) > 50 else content
            else:
                conv.last_message_preview = None
            await conv.save()

        return msg
