import pytest

from app.db.migrations.m0002_rename_adjective_style_tags import RENAMES, run
from app.models.betadocs import BetaDocument
from app.models.routebase import RouteDocument
from app.models.tags import TagDocument
from app.models.topos import TopoDocument
from app.models.users import UserDocument
from app.schemas.betadocs import BetaCreate, RouteDesc, SectionInsert
from app.schemas.topos import TopoCreate, TopoDesc, SectionInsert as TopoSectionInsert, TopoScheme, TopoLine, TopoRouteMetadata
from app.services.betadocs import BetaDocsCoreService
from app.services.topos import ToposCoreService

async def _seed_old_tag(slug: str, category: str = "style") -> None:
    await TagDocument(id=slug, category=category, translations={"en": slug.title(), "pl": slug}).insert()


@pytest.mark.asyncio
async def test_renames_route_tag_stats(test_route):
    await RouteDocument.get_motor_collection().update_one(
        {"_id": test_route.id}, {"$set": {"tag_stats": {"crimpy": 3, "unrelated": 1}}}
    )

    await run()

    route = await RouteDocument.get(test_route.id)
    assert route.tag_stats == {"crimp": 3, "unrelated": 1}


@pytest.mark.asyncio
async def test_renames_user_route_preferences(test_user):
    await UserDocument.get_motor_collection().update_one(
        {"_id": test_user.id}, {"$set": {"route_preferences": ["pockety", "balance"]}}
    )

    await run()

    user = await UserDocument.get(test_user.id)
    assert set(user.route_preferences) == {"pocket", "balance"}


@pytest.mark.asyncio
async def test_renames_hashtag_reference_in_beta_description(test_user, test_route):
    payload = BetaCreate(route_id=test_route.id)
    beta_data = await BetaDocsCoreService.create_beta(payload, test_user)
    beta_id = beta_data["id"]
    html = 'Crux is <span data-type="hashtag" data-id="juggy" data-label="Juggy">#juggy</span> here'
    await BetaDocsCoreService.insert_section(
        str(beta_id), SectionInsert(insert_at=-1, data=RouteDesc(description=html)), test_user
    )

    await run()

    beta = await BetaDocument.get(beta_id)
    assert 'data-id="jug"' in beta.items[0].description
    assert 'data-id="juggy"' not in beta.items[0].description


@pytest.mark.asyncio
async def test_renames_formations_and_styles_on_topo_lines(test_user):
    from beanie import PydanticObjectId
    from app.models.routebase import CragDocument
    crag = await CragDocument(
        name="Test Crag", area="Test Area", country_id=PydanticObjectId(), country_name="Testland"
    ).insert()

    payload = TopoCreate(crag_id=crag.id)
    topo_data = await ToposCoreService.create_topo(payload, test_user)
    topo_id = topo_data["id"]

    scheme = TopoScheme(
        image_url="", thumbnail_url=None, height=0, width=0,
        lines=[TopoLine(metadata=TopoRouteMetadata(formations=["slopery"], styles=["pinchy", "shouldery"]))],
    )
    await ToposCoreService.insert_section(str(topo_id), TopoSectionInsert(insert_at=-1, data=scheme), test_user)

    await run()

    topo = await TopoDocument.get(topo_id)
    line = topo.items[0].lines[0]
    assert line.metadata.formations == ["sloper"]
    assert set(line.metadata.styles) == {"pinch", "shoulder"}


@pytest.mark.asyncio
async def test_replaces_tag_documents_preserving_category_and_translations():
    await _seed_old_tag("crimpy")

    await run()

    assert await TagDocument.get("crimpy") is None
    new_tag = await TagDocument.get("crimp")
    assert new_tag is not None
    assert new_tag.category == "style"
    assert new_tag.translations == {"en": "Crimpy", "pl": "crimpy"}


@pytest.mark.asyncio
async def test_is_safe_to_run_twice(test_route):
    await RouteDocument.get_motor_collection().update_one(
        {"_id": test_route.id}, {"$set": {"tag_stats": {"crimpy": 2}}}
    )
    await _seed_old_tag("crimpy")

    await run()
    await run()

    route = await RouteDocument.get(test_route.id)
    assert route.tag_stats == {"crimp": 2}
    assert await TagDocument.get("crimpy") is None
    assert await TagDocument.get("crimp") is not None


def test_renames_cover_every_former_adjective_style_tag():
    assert set(RENAMES.keys()) == {"crimpy", "slopery", "pinchy", "pockety", "juggy", "shouldery"}
    assert set(RENAMES.values()) == {"crimp", "sloper", "pinch", "pocket", "jug", "shoulder"}
