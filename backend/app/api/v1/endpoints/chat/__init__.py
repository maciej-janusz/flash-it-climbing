from fastapi import APIRouter
from app.api.v1.endpoints.chat.history import router as history_router
from app.api.v1.endpoints.chat.ws import router as ws_router

router = APIRouter()
router.include_router(history_router, tags=["chat-history"])
router.include_router(ws_router, tags=["chat-ws"])
