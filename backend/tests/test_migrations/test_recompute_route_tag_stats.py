import pytest
from beanie import PydanticObjectId

from app.db.migrations.m0004_recompute_route_tag_stats import run
from app.models.routebase import CragDocument, RouteDocument
from app.schemas.betadocs import BetaCreate, RouteDescCreate, SectionInsert
from app.schemas.topos import TopoCreate, TopoLine, TopoRouteMetadata, TopoSchemeCreate
from app.schemas.topos import SectionInsert as TopoSectionInsert
from app.services.betadocs import BetaDocsCoreService
from app.services.topos import ToposCoreService

pytestmark = pytest.mark.asyncio

HASHTAG = '<span data-type="hashtag" data-id="{}">#{}</span>'


async def test_recomputes_drifted_stats_from_betas_and_topos(test_user, test_route):
    beta = await BetaDocsCoreService.create_beta(BetaCreate(route_id=test_route.id), test_user)
    description = HASHTAG.format("crimp", "crimp") + HASHTAG.format("crimp", "crimp") + HASHTAG.format("slab", "slab")
    await BetaDocsCoreService.insert_section(str(beta["id"]), SectionInsert(data=RouteDescCreate(description=description)), test_user)

    crag = CragDocument(name="Crag", area="Area", country_id=PydanticObjectId(), country_name="Testland")
    await crag.insert()
    topo = await ToposCoreService.create_topo(TopoCreate(crag_id=crag.id), test_user)
    line = TopoLine(route_id=test_route.id, metadata=TopoRouteMetadata(formations=["slab"], styles=["slab"]))
    await ToposCoreService.insert_section(str(topo["id"]), TopoSectionInsert(data=TopoSchemeCreate(lines=[line])), test_user)

    # Drifted: a stale tag that no document carries any more, a zero entry and wrong counts.
    await RouteDocument.get_motor_collection().update_one(
        {"_id": test_route.id}, {"$set": {"tag_stats": {"roof": 2, "crimp": 5, "jug": 0}}}
    )

    await run()

    route = await RouteDocument.get(test_route.id)
    assert route.tag_stats == {"crimp": 2, "slab": 2}

    # Re-running changes nothing.
    await run()
    assert (await RouteDocument.get(test_route.id)).tag_stats == {"crimp": 2, "slab": 2}


async def test_clears_stats_of_routes_without_tagged_documents(test_route):
    await RouteDocument.get_motor_collection().update_one(
        {"_id": test_route.id}, {"$set": {"tag_stats": {"roof": 1}}}
    )
    await run()
    assert (await RouteDocument.get(test_route.id)).tag_stats == {}
