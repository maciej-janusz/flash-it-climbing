import pytest

from app.db.migrations.m0003_backfill_mention_section_ids import run
from app.models.betadocs import BetaDocument
from app.models.topos import TopoDocument
from app.schemas.betadocs import BetaCreate, Hold, HoldType, RouteDesc, RouteScheme, SectionInsert
from app.schemas.topos import TopoCreate, TopoDesc, TopoLine, TopoScheme
from app.schemas.topos import SectionInsert as TopoSectionInsert
from app.services.betadocs import BetaDocsCoreService
from app.services.topos import ToposCoreService

pytestmark = pytest.mark.asyncio


async def test_stamps_section_id_onto_a_resolvable_beta_mention(test_user, test_route):
    payload = BetaCreate(route_id=test_route.id)
    beta_data = await BetaDocsCoreService.create_beta(payload, test_user)
    beta_id = beta_data["id"]

    hold = Hold(type=HoldType.LEFT, x=0.5, y=0.5, size=0.02)
    scheme = await BetaDocsCoreService.insert_section(
        str(beta_id), SectionInsert(insert_at=-1, data=RouteScheme(image_url="", height=0, width=0, holds=[hold])), test_user
    )
    html = f'Start on <span data-type="holdTag" data-hold-id="{hold.id}" data-ref-id="S1" data-label="1" data-display-name="S1-1">#S1-1</span>'
    await BetaDocsCoreService.insert_section(str(beta_id), SectionInsert(insert_at=-1, data=RouteDesc(description=html)), test_user)

    await run()

    beta = await BetaDocument.get(beta_id)
    desc_item = next(i for i in beta.items if isinstance(i, RouteDesc))
    assert f'data-section-id="{scheme.id}"' in desc_item.description
    # Legacy attributes are left in place, not stripped.
    assert 'data-ref-id="S1"' in desc_item.description


async def test_leaves_a_dangling_mention_untouched(test_user, test_route):
    payload = BetaCreate(route_id=test_route.id)
    beta_data = await BetaDocsCoreService.create_beta(payload, test_user)
    beta_id = beta_data["id"]

    await BetaDocsCoreService.insert_section(
        str(beta_id), SectionInsert(insert_at=-1, data=RouteScheme(image_url="", height=0, width=0, holds=[])), test_user
    )
    html = 'Start on <span data-type="holdTag" data-hold-id="does-not-exist" data-display-name="S1-1">#S1-1</span>'
    await BetaDocsCoreService.insert_section(str(beta_id), SectionInsert(insert_at=-1, data=RouteDesc(description=html)), test_user)

    await run()

    beta = await BetaDocument.get(beta_id)
    desc_item = next(i for i in beta.items if isinstance(i, RouteDesc))
    assert "data-section-id" not in desc_item.description


async def test_is_a_no_op_on_a_second_run(test_user, test_route):
    payload = BetaCreate(route_id=test_route.id)
    beta_data = await BetaDocsCoreService.create_beta(payload, test_user)
    beta_id = beta_data["id"]

    hold = Hold(type=HoldType.LEFT, x=0.5, y=0.5, size=0.02)
    await BetaDocsCoreService.insert_section(
        str(beta_id), SectionInsert(insert_at=-1, data=RouteScheme(image_url="", height=0, width=0, holds=[hold])), test_user
    )
    html = f'<span data-type="holdTag" data-hold-id="{hold.id}">#1</span>'
    await BetaDocsCoreService.insert_section(str(beta_id), SectionInsert(insert_at=-1, data=RouteDesc(description=html)), test_user)

    await run()
    first_pass = (await BetaDocument.get(beta_id)).items
    desc_after_first = next(i for i in first_pass if isinstance(i, RouteDesc)).description

    await run()
    desc_after_second = next(i for i in (await BetaDocument.get(beta_id)).items if isinstance(i, RouteDesc)).description

    assert desc_after_first == desc_after_second
    assert desc_after_first.count("data-section-id") == 1


async def test_stamps_section_id_onto_a_resolvable_topo_mention(test_user):
    from beanie import PydanticObjectId
    from app.models.routebase import CragDocument
    crag = await CragDocument(
        name="Test Crag", area="Test Area", country_id=PydanticObjectId(), country_name="Testland"
    ).insert()

    payload = TopoCreate(crag_id=crag.id)
    topo_data = await ToposCoreService.create_topo(payload, test_user)
    topo_id = topo_data["id"]

    line = TopoLine()
    scheme = await ToposCoreService.insert_section(
        str(topo_id), TopoSectionInsert(insert_at=-1, data=TopoScheme(image_url="", height=0, width=0, lines=[line])), test_user
    )
    html = f'<span data-type="holdTag" data-hold-id="{line.id}" data-display-name="S1-1">#S1-1</span>'
    await ToposCoreService.insert_section(str(topo_id), TopoSectionInsert(insert_at=-1, data=TopoDesc(description=html)), test_user)

    await run()

    topo = await TopoDocument.get(topo_id)
    desc_item = next(i for i in topo.items if isinstance(i, TopoDesc))
    assert f'data-section-id="{scheme.id}"' in desc_item.description
