"""Renames six style tags from their adjective form (describing a route's character,
e.g. "this route is crimpy") to the plain hold-type noun (e.g. "crimp") — for
consistency with the newer `grip` category, whose tags are already nouns
(overgrip/undercling/...), and to make "Crimp" (a hold shape) read distinctly from
"Crimp grip" (a technique) instead of colliding with "Crimpy".

A tag's slug is referenced from five places, all of which must move together or a
route/beta/topo silently loses its tag:
- `TagDocument._id` itself
- `RouteDocument.tag_stats` (dict keyed by slug)
- `UserDocument.route_preferences` (list of slugs)
- `TopoLine.metadata.formations`/`styles` (lists of slugs, embedded in TopoDocument.items)
- `#hashtag` spans embedded in RouteDesc/TopoDesc description HTML (`data-id="<slug>"`,
  extracted by `app.services.utils.extract_tags`)
"""
import logging

from app.models.betadocs import BetaDocument
from app.models.routebase import RouteDocument
from app.models.tags import TagDocument
from app.models.topos import TopoDocument
from app.models.users import UserDocument
from app.schemas.betadocs import RouteDesc
from app.schemas.topos import TopoDesc, TopoScheme

logger = logging.getLogger(__name__)

NAME = "0002_rename_adjective_style_tags"

RENAMES = {
    "crimpy": "crimp",
    "slopery": "sloper",
    "pinchy": "pinch",
    "pockety": "pocket",
    "juggy": "jug",
    "shouldery": "shoulder",
}


async def _rename_tag_stats() -> int:
    updated = 0
    async for route in RouteDocument.find_all():
        if not any(old in route.tag_stats for old in RENAMES):
            continue
        new_stats = {RENAMES.get(slug, slug): count for slug, count in route.tag_stats.items()}
        await RouteDocument.get_motor_collection().update_one(
            {"_id": route.id}, {"$set": {"tag_stats": new_stats}}
        )
        updated += 1
    return updated


async def _rename_route_preferences() -> int:
    updated = 0
    async for user in UserDocument.find_all():
        if not any(old in user.route_preferences for old in RENAMES):
            continue
        new_prefs = [RENAMES.get(slug, slug) for slug in user.route_preferences]
        await UserDocument.get_motor_collection().update_one(
            {"_id": user.id}, {"$set": {"route_preferences": new_prefs}}
        )
        updated += 1
    return updated


async def _rename_in_beta_descriptions() -> int:
    updated = 0
    async for beta in BetaDocument.find_all():
        changed = False
        for item in beta.items:
            if not isinstance(item, RouteDesc) or not item.description:
                continue
            new_description = item.description
            for old, new in RENAMES.items():
                new_description = new_description.replace(f'data-id="{old}"', f'data-id="{new}"')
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


async def _rename_in_topos() -> int:
    updated = 0
    async for topo in TopoDocument.find_all():
        changed = False
        for item in topo.items:
            if isinstance(item, TopoDesc) and item.description:
                new_description = item.description
                for old, new in RENAMES.items():
                    new_description = new_description.replace(f'data-id="{old}"', f'data-id="{new}"')
                if new_description != item.description:
                    item.description = new_description
                    changed = True
            elif isinstance(item, TopoScheme):
                for line in item.lines:
                    for old, new in RENAMES.items():
                        if old in line.metadata.formations:
                            line.metadata.formations = [new if f == old else f for f in line.metadata.formations]
                            changed = True
                        if old in line.metadata.styles:
                            line.metadata.styles = [new if s == old else s for s in line.metadata.styles]
                            changed = True
        if changed:
            await TopoDocument.get_motor_collection().update_one(
                {"_id": topo.id},
                {"$set": {"items": [i.model_dump(by_alias=True) for i in topo.items]}},
            )
            updated += 1
    return updated


async def _replace_tag_documents() -> None:
    for old, new in RENAMES.items():
        old_doc = await TagDocument.get(old)
        if old_doc is None:
            continue
        # Only overwrite the new slug's document if the seeder hasn't already created
        # it with the intended (possibly different) category/translations; existence
        # alone means "already handled", since the seeder is the source of truth for
        # what a slug's category/translations should be going forward.
        if await TagDocument.get(new) is None:
            await TagDocument(id=new, category=old_doc.category, translations=old_doc.translations).insert()
        await old_doc.delete()


async def run() -> None:
    tag_stats = await _rename_tag_stats()
    logger.info("Renamed tag_stats on %d route document(s)", tag_stats)

    preferences = await _rename_route_preferences()
    logger.info("Renamed route_preferences on %d user document(s)", preferences)

    betas = await _rename_in_beta_descriptions()
    logger.info("Renamed hashtag references in %d beta document(s)", betas)

    topos = await _rename_in_topos()
    logger.info("Renamed tag references in %d topo document(s)", topos)

    await _replace_tag_documents()
    logger.info("Replaced %d renamed tag document(s)", len(RENAMES))
