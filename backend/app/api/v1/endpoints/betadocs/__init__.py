from fastapi import APIRouter
from .deps import current_active_user
from .core import router as core_router
from .scheme import router as scheme_router
from .text import router as text_router
from .media import router as media_router

router = APIRouter()
router.include_router(core_router, prefix="/v1/betadocs", tags=["Betas"])
router.include_router(scheme_router, prefix="/v1/betadocs", tags=["Betas"])
router.include_router(text_router, prefix="/v1/betadocs", tags=["Betas"])
router.include_router(media_router, prefix="/v1/betadocs", tags=["Betas"])
