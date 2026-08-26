import logging
from collections.abc import Sequence
from typing import Type

from beanie import Document, init_beanie
from motor.motor_asyncio import AsyncIOMotorClient, AsyncIOMotorDatabase

from ..core.config import get_settings


logger = logging.getLogger(__name__)


def create_client() -> AsyncIOMotorClient:
    settings = get_settings()
    return AsyncIOMotorClient(settings.mongo_uri, tz_aware=True)


async def init_beanie_for_models(
    db: AsyncIOMotorDatabase, document_models: Sequence[Type[Document]]
) -> None:
    await init_beanie(database=db, document_models=list(document_models))
    logger.info("Beanie initialised successfully")

