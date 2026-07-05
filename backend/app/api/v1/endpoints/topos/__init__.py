from fastapi import APIRouter
from .core import router as core_router
from .scheme import router as scheme_router
from .media import router as media_router
from .text import router as text_router

router = APIRouter()
router.include_router(core_router, prefix="/v1/topos", tags=["Topos"])
router.include_router(scheme_router, prefix="/v1/topos", tags=["Topos"])
router.include_router(media_router, prefix="/v1/topos", tags=["Topos"])
router.include_router(text_router, prefix="/v1/topos", tags=["Topos"])
