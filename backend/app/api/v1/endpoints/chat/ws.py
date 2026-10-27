import asyncio
import json
import logging
import time
from collections import deque
import redis.asyncio as redis
from fastapi import APIRouter, WebSocket, WebSocketDisconnect, Depends
from beanie import PydanticObjectId
from app.auth.user_manager import get_user_manager, UserManager
from app.auth.auth_config import get_jwt_strategy
from app.services.chat_service import ChatService
from app.core.config import get_settings
from typing import Dict, Set

logger = logging.getLogger(__name__)

router = APIRouter()

# Per-connection budget for incoming frames. Generous for a human (typing indicators
# included) but stops a script from using one socket to flood the DB with messages.
WS_RATE_LIMIT_MESSAGES = 60
WS_RATE_LIMIT_WINDOW_SECONDS = 10.0


class MessageRateLimiter:
    """Sliding-window limiter for one WebSocket connection."""

    def __init__(self, max_messages: int = WS_RATE_LIMIT_MESSAGES, window: float = WS_RATE_LIMIT_WINDOW_SECONDS):
        self.max_messages = max_messages
        self.window = window
        self._timestamps: deque[float] = deque()

    def allow(self) -> bool:
        now = time.monotonic()
        while self._timestamps and now - self._timestamps[0] > self.window:
            self._timestamps.popleft()
        if len(self._timestamps) >= self.max_messages:
            return False
        self._timestamps.append(now)
        return True


def is_origin_allowed(origin: str | None) -> bool:
    """Browsers always send Origin on a WebSocket handshake, so a cross-site page cannot
    hide it. A missing header means a non-browser client, which has no victim's cookie to
    ride, so it is let through to the normal cookie authentication."""
    if origin is None:
        return True
    return origin in get_settings().cors_origins

class ConnectionManager:
    def __init__(self):
        self.active_connections: Dict[str, Set[WebSocket]] = {}
        self.redis: redis.Redis = None
        self.pubsub = None
        self.listen_task = None
        self.CHANNEL = "chat_events"

    async def startup(self):
        settings = get_settings()
        self.redis = redis.from_url(settings.redis_url, decode_responses=True)
        self.pubsub = self.redis.pubsub()
        await self.pubsub.subscribe(self.CHANNEL)
        self.listen_task = asyncio.create_task(self._listen_to_redis())

    async def shutdown(self):
        if self.listen_task:
            self.listen_task.cancel()
        if self.pubsub:
            await self.pubsub.unsubscribe(self.CHANNEL)
            await self.pubsub.close()
        if self.redis:
            await self.redis.close()

    async def _listen_to_redis(self):
        try:
            async for message in self.pubsub.listen():
                if message["type"] == "message":
                    data = json.loads(message["data"])
                    await self._handle_redis_message(data)
        except asyncio.CancelledError:
            pass
        except Exception as e:
            logger.error("Redis listen error: %s", e, exc_info=e)

    async def _handle_redis_message(self, data: dict):
        action = data.get("action")
        payload = data.get("payload")

        if action == "broadcast_status":
            for sockets in self.active_connections.values():
                for conn in list(sockets):
                    try:
                        await conn.send_json(payload)
                    except Exception:
                        pass
        elif action == "personal_message":
            user_id = data.get("user_id")
            if user_id in self.active_connections:
                for ws in list(self.active_connections[user_id]):
                    try:
                        await ws.send_json(payload)
                    except Exception:
                        pass

    async def connect(self, user_id: str, websocket: WebSocket):
        if user_id not in self.active_connections:
            self.active_connections[user_id] = set()
        self.active_connections[user_id].add(websocket)

        if self.redis:
            await self.redis.sadd("online_users", user_id)
            online_users = await self.redis.smembers("online_users")
        else:
            online_users = list(self.active_connections.keys())

        await websocket.send_json({
            "type": "online_users_list",
            "users": list(online_users)
        })
        if len(self.active_connections[user_id]) == 1:
            await self.broadcast_user_status(user_id, "online")

    async def disconnect(self, user_id: str, websocket: WebSocket):
        if user_id in self.active_connections:
            self.active_connections[user_id].discard(websocket)
            if not self.active_connections[user_id]:
                del self.active_connections[user_id]
                if self.redis:
                    await self.redis.srem("online_users", user_id)
                await self.broadcast_user_status(user_id, "offline")
        
    async def send_personal_message(self, message: dict, user_id: str):
        if self.redis:
            data = {
                "action": "personal_message",
                "user_id": user_id,
                "payload": message
            }
            await self.redis.publish(self.CHANNEL, json.dumps(data))
        else:
            if user_id in self.active_connections:
                for ws in list(self.active_connections[user_id]):
                    try:
                        await ws.send_json(message)
                    except Exception:
                        pass

    async def broadcast_user_status(self, user_id: str, status: str):
        msg = {"type": "user_status", "user_id": user_id, "status": status}
        if self.redis:
            data = {
                "action": "broadcast_status",
                "payload": msg
            }
            await self.redis.publish(self.CHANNEL, json.dumps(data))
        else:
            for sockets in self.active_connections.values():
                for connection in list(sockets):
                    try:
                        await connection.send_json(msg)
                    except Exception:
                        pass

manager = ConnectionManager()

@router.websocket("/ws")
async def websocket_endpoint(
    websocket: WebSocket,
    user_manager: UserManager = Depends(get_user_manager)
):
    if not is_origin_allowed(websocket.headers.get("origin")):
        # Closing before accept() rejects the handshake with HTTP 403.
        await websocket.close(code=1008)
        return

    await websocket.accept()

    try:
        token = websocket.cookies.get("flashit_token")
        if not token:
            raise ValueError("Not authorized")
            
        strategy = get_jwt_strategy()
        user = await strategy.read_token(token, user_manager)
        
        if not user or not user.is_active:
            raise ValueError("Invalid token")
            
    except ValueError:
        await websocket.close(code=1008)
        return

    user_id_str = str(user.id)
    
    rate_limiter = MessageRateLimiter()

    try:
        await manager.connect(user_id_str, websocket)
        while True:
            data = await websocket.receive_json()
            if not rate_limiter.allow():
                continue
            msg_type = data.get("type")

            try:
                if msg_type == "chat_message":
                    conv_id = PydanticObjectId(data.get("conversation_id"))
                    content = data.get("content", "")

                    if not content or not isinstance(content, str) or len(content) > 2000:
                        continue

                    recipient_id_str = str(await ChatService.resolve_counterpart(conv_id, user.id))
                    saved_msg = await ChatService.save_message(conv_id, user.id, content)

                    msg_dict = {
                        "type": "chat_message",
                        "message": {
                            "id": str(saved_msg.id),
                            "conversation_id": str(conv_id),
                            "sender_id": user_id_str,
                            "content": content,
                            "created_at": saved_msg.created_at.isoformat(),
                            "is_read": False,
                            "is_deleted": False
                        }
                    }
                    await manager.send_personal_message(msg_dict, recipient_id_str)
                    if recipient_id_str != user_id_str:
                        await manager.send_personal_message(msg_dict, user_id_str)

                elif msg_type in ("typing_start", "typing_stop"):
                    conv_id = PydanticObjectId(data.get("conversation_id"))
                    recipient_id_str = str(await ChatService.resolve_counterpart(conv_id, user.id))
                    await manager.send_personal_message({
                        "type": "typing",
                        "user_id": user_id_str,
                        "is_typing": msg_type == "typing_start"
                    }, recipient_id_str)

                elif msg_type == "messages_read":
                    conv_id = PydanticObjectId(data.get("conversation_id"))
                    recipient_id_str = str(await ChatService.resolve_counterpart(conv_id, user.id))
                    await ChatService.mark_messages_as_read(conv_id, user.id)

                    await manager.send_personal_message({
                        "type": "messages_read",
                        "conversation_id": str(conv_id),
                        "user_id": user_id_str
                    }, recipient_id_str)

                elif msg_type == "delete_message":
                    message_id = PydanticObjectId(data.get("message_id"))
                    msg = await ChatService.soft_delete_message(message_id, user)
                    recipient_id_str = str(await ChatService.resolve_counterpart(msg.conversation_id, user.id))
                    ws_msg = {
                        "type": "message_deleted",
                        "message_id": str(msg.id),
                        "conversation_id": str(msg.conversation_id)
                    }
                    await manager.send_personal_message(ws_msg, recipient_id_str)
                    if recipient_id_str != user_id_str:
                        await manager.send_personal_message(ws_msg, user_id_str)

            except Exception as e:
                logger.warning("WS message handling error for user %s: %s", user_id_str, e)

    except WebSocketDisconnect:
        pass
    finally:
        await manager.disconnect(user_id_str, websocket)
