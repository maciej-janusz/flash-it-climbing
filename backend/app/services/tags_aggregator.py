from collections import Counter, defaultdict

from beanie import PydanticObjectId
from app.models.routebase import RouteDocument

class TagsAggregator:
    @staticmethod
    async def modify_tag_stats(route_id: PydanticObjectId, tags_to_add: list[str] = None, tags_to_remove: list[str] = None) -> None:
        if not tags_to_add and not tags_to_remove:
            return
            
        inc_query = {}
        
        for t in (tags_to_add or []):
            inc_query[f"tag_stats.{str(t)}"] = inc_query.get(f"tag_stats.{str(t)}", 0) + 1
            
        for t in (tags_to_remove or []):
            inc_query[f"tag_stats.{str(t)}"] = inc_query.get(f"tag_stats.{str(t)}", 0) - 1
            
        if not inc_query:
            return
            
        # Atomic update
        await RouteDocument.find_one({"_id": route_id}).update({"$inc": inc_query})


def topo_line_tags(line) -> set[str]:
    """The tags a topo line contributes to its route's stats: its formation and style
    slugs, each counted once per line. A line not assigned to a route contributes none."""
    if not getattr(line, "route_id", None) or not getattr(line, "metadata", None):
        return set()
    return set(line.metadata.formations) | set(line.metadata.styles)


def topo_lines_tag_counts(lines) -> Counter:
    """(route_id, tag) -> how many of these lines carry that tag for that route."""
    counts: Counter = Counter()
    for line in lines or []:
        for tag in topo_line_tags(line):
            counts[(line.route_id, tag)] += 1
    return counts


async def apply_tag_count_diff(old: Counter, new: Counter) -> None:
    """Moves each route's tag_stats from `old` to `new` with one atomic $inc per route.
    Meant to run only after the document change it describes has been committed."""
    added: dict = defaultdict(list)
    removed: dict = defaultdict(list)
    for (route_id, tag), count in (new - old).items():
        added[route_id].extend([tag] * count)
    for (route_id, tag), count in (old - new).items():
        removed[route_id].extend([tag] * count)
    for route_id in set(added) | set(removed):
        await TagsAggregator.modify_tag_stats(
            route_id, tags_to_add=added.get(route_id), tags_to_remove=removed.get(route_id)
        )
