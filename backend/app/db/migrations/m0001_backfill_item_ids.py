"""Item-id migration backfill.

Every BetaDocument/TopoDocument item (desc/media/scheme) predating the item-id
migration is missing a stable `id` and/or a correct `order`. Beanie fills a missing
`id` in memory via the field's `default_factory` as soon as a document is loaded —
but only in memory: on a document that has never been saved since, every read
fabricates a *different* random id, which desyncs whatever id a client was just shown
from whatever id the next request's fresh read produces, breaking every id-addressed
section/hold/line endpoint for that document. This migration reads every document
once and writes its items back so `id` is pinned for good, and `order` matches the
item's current array position.
"""
import logging

from app.models.betadocs import BetaDocument
from app.models.topos import TopoDocument

logger = logging.getLogger(__name__)

NAME = "0001_backfill_item_ids"


async def _backfill_betas() -> int:
    migrated = 0
    async for beta in BetaDocument.find_all():
        for index, item in enumerate(beta.items):
            item.order = index
        await BetaDocument.get_motor_collection().update_one(
            {"_id": beta.id},
            {"$set": {"items": [i.model_dump(by_alias=True) for i in beta.items]}},
        )
        migrated += 1
    return migrated


async def _backfill_topos() -> int:
    migrated = 0
    async for topo in TopoDocument.find_all():
        for index, item in enumerate(topo.items):
            item.order = index
        await TopoDocument.get_motor_collection().update_one(
            {"_id": topo.id},
            {"$set": {"items": [i.model_dump(by_alias=True) for i in topo.items]}},
        )
        migrated += 1
    return migrated


async def run() -> None:
    beta_count = await _backfill_betas()
    logger.info("Backfilled %d beta document(s)", beta_count)

    topo_count = await _backfill_topos()
    logger.info("Backfilled %d topo document(s)", topo_count)
