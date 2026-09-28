"""Backfills `data-section-id` onto existing `@`-mention spans in beta/topo descriptions.

Mentions on a hold/line are embedded in rich-text HTML as
`<span data-type="holdTag" data-hold-id="...">`. Until now the *section* a hold
belonged to was only ever recorded as a frozen, cosmetic `data-ref-id`/`data-display-name`
pair (computed from the now-removed `ref_id` field at the moment the mention was
created). The viewer/editor now compute a mention's displayed label live — section
type+position, hold position, hold type — every time, which requires knowing *which*
section (by its stable id) a mentioned hold currently lives in, not just the hold's own
id. This migration derives that mapping once per document (a hold's id is unique within
its document, so "which scheme currently contains a hold with this id" is unambiguous)
and stamps it onto every resolvable mention. A mention whose hold no longer exists is
left untouched — it already renders as struck-through via the existing "not found" path,
with or without a `data-section-id`.
"""
import logging
import re

from app.models.betadocs import BetaDocument
from app.models.topos import TopoDocument
from app.schemas.betadocs import RouteDesc, RouteScheme
from app.schemas.topos import TopoDesc, TopoScheme

logger = logging.getLogger(__name__)

NAME = "0003_backfill_mention_section_ids"

_SPAN_RE = re.compile(r"<span\b[^>]*>")


def _add_section_ids(html: str, hold_to_section: dict[str, str]) -> str:
    def replace(match: re.Match) -> str:
        tag = match.group(0)
        if 'data-type="holdTag"' not in tag or "data-section-id=" in tag:
            return tag
        hold_id_match = re.search(r'data-hold-id="([^"]+)"', tag)
        if not hold_id_match:
            return tag
        section_id = hold_to_section.get(hold_id_match.group(1))
        if not section_id:
            return tag  # dangling mention — hold no longer exists, nothing to stamp
        return tag.replace("<span ", f'<span data-section-id="{section_id}" ', 1)

    return _SPAN_RE.sub(replace, html)


async def _backfill_betas() -> int:
    updated = 0
    async for beta in BetaDocument.find_all():
        hold_to_section = {
            hold.id: item.id
            for item in beta.items
            if isinstance(item, RouteScheme)
            for hold in item.holds
        }
        if not hold_to_section:
            continue

        changed = False
        for item in beta.items:
            if isinstance(item, RouteDesc) and item.description:
                new_description = _add_section_ids(item.description, hold_to_section)
                if new_description != item.description:
                    item.description = new_description
                    changed = True

        if changed:
            await BetaDocument.get_motor_collection().update_one(
                {"_id": beta.id},
                {"$set": {"items": [i.model_dump(by_alias=True) for i in beta.items]}},
            )
            updated += 1
    return updated


async def _backfill_topos() -> int:
    updated = 0
    async for topo in TopoDocument.find_all():
        hold_to_section = {
            line.id: item.id
            for item in topo.items
            if isinstance(item, TopoScheme)
            for line in item.lines
        }
        if not hold_to_section:
            continue

        changed = False
        for item in topo.items:
            if isinstance(item, TopoDesc) and item.description:
                new_description = _add_section_ids(item.description, hold_to_section)
                if new_description != item.description:
                    item.description = new_description
                    changed = True

        if changed:
            await TopoDocument.get_motor_collection().update_one(
                {"_id": topo.id},
                {"$set": {"items": [i.model_dump(by_alias=True) for i in topo.items]}},
            )
            updated += 1
    return updated


async def run() -> None:
    beta_count = await _backfill_betas()
    logger.info("Backfilled mention section ids in %d beta document(s)", beta_count)

    topo_count = await _backfill_topos()
    logger.info("Backfilled mention section ids in %d topo document(s)", topo_count)
