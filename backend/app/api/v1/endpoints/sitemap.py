from typing import Dict, List

from beanie import Document
from fastapi import APIRouter
from fastapi_cache.decorator import cache

from app.models.betadocs import BetaDocument
from app.models.routebase import CragDocument, RouteDocument
from app.models.topos import TopoDocument

router = APIRouter()

MAX_IDS_PER_COLLECTION = 10_000


async def _collect_ids(model: type[Document]) -> List[str]:
    """Newest documents first, so the cap drops the least interesting ids."""
    docs = await (
        model.get_motor_collection()
        .find({}, {"_id": 1})
        .sort("_id", -1)
        .to_list(length=MAX_IDS_PER_COLLECTION)
    )
    return [str(doc["_id"]) for doc in docs]


@router.get("", response_model=Dict[str, List[str]])
@cache(expire=3600)
async def get_sitemap_ids():
    return {
        "routes": await _collect_ids(RouteDocument),
        "crags": await _collect_ids(CragDocument),
        "betas": await _collect_ids(BetaDocument),
        "topos": await _collect_ids(TopoDocument),
    }
