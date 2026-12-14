"""Recomputes every route's `tag_stats` from the documents that feed it.

`tag_stats` is maintained incrementally ($inc on every edit), and until the save-path
fixes that ship alongside this migration a few paths let it drift from the documents:
- a topo line's metadata change moved the stats *before* its write was committed, so a
  rejected (409) write still moved them;
- replacing a scheme's lines, deleting a scheme section and deleting a topo never took
  the removed lines' tags back out.

The sources, matching exactly what the write paths count going forward:
- each `#hashtag` in a BetaDocument's RouteDesc description, once per occurrence
  (`extract_tags`), credited to the beta's route;
- each TopoLine assigned to a route, once per distinct formation/style slug on it
  (`topo_line_tags`).

Absolute recompute, so safe to re-run. Routes whose stats are already right are left
untouched; tags whose count is zero are dropped.
"""
import logging
from collections import Counter, defaultdict

from app.models.betadocs import BetaDocument
from app.models.routebase import RouteDocument
from app.models.topos import TopoDocument
from app.schemas.betadocs import RouteDesc
from app.schemas.topos import TopoScheme
from app.services.tags_aggregator import topo_lines_tag_counts
from app.services.utils import extract_tags

logger = logging.getLogger(__name__)

NAME = "0004_recompute_route_tag_stats"


async def _expected_stats() -> dict[str, Counter]:
    """str(route_id) -> Counter(tag -> count)."""
    stats: dict[str, Counter] = defaultdict(Counter)

    async for beta in BetaDocument.find_all():
        for item in beta.items:
            if isinstance(item, RouteDesc) and item.description:
                stats[str(beta.route_id)].update(extract_tags(item.description))

    async for topo in TopoDocument.find_all():
        lines = [line for item in topo.items if isinstance(item, TopoScheme) for line in item.lines]
        for (route_id, tag), count in topo_lines_tag_counts(lines).items():
            stats[str(route_id)][tag] += count

    return stats


async def run() -> None:
    expected = await _expected_stats()
    updated = 0
    async for route in RouteDocument.find_all():
        new_stats = {tag: count for tag, count in expected.get(str(route.id), Counter()).items() if count > 0}
        if new_stats == (route.tag_stats or {}):
            continue
        await RouteDocument.get_motor_collection().update_one(
            {"_id": route.id}, {"$set": {"tag_stats": new_stats}}
        )
        updated += 1
    logger.info("Recomputed tag_stats on %d route document(s)", updated)
