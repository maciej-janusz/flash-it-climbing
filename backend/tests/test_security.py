"""Regression tests for authorization and input-trust boundaries.

Each test here corresponds to a way a client could previously reach data or storage
objects it did not own. They are grouped in one file so the boundaries are easy to
review together.
"""
import pytest
from beanie import PydanticObjectId
from fastapi import HTTPException

from app.models.betadocs import BetaDocument
from app.models.chat import Conversation
from app.models.routebase import CragDocument, RouteDocument
from app.models.topos import TopoDocument
from app.schemas.betadocs import (
    BetaCreate, ImageMediaCreate, RouteSchemeCreate, SectionInsert,
)
from app.schemas.topos import (
    ImageMediaCreate as TopoImageMediaCreate,
    SectionInsert as TopoSectionInsert,
    TopoCreate,
    TopoSchemeCreate,
)
from app.schemas.routebase import RouteType
from app.schemas.users import UserUpdate
from app.schemas.utils import MAX_COMPLETE_SET, MAX_PAGE_SIZE
from app.services.betadocs.core import BetaDocsCoreService
from app.services.chat_service import ChatService
from app.services.topos.core import ToposCoreService

pytestmark = pytest.mark.asyncio


# --- Storage URLs may only ever be set by an upload endpoint -------------------------

VICTIM_URL = "http://localhost:9000/flashit-media/avatars/victim.png"


@pytest.mark.parametrize(
    "model, forbidden",
    [
        (RouteSchemeCreate, {"image_url", "thumbnail_url", "canvas_url", "width", "height"}),
        (TopoSchemeCreate, {"image_url", "thumbnail_url", "width", "height"}),
        (ImageMediaCreate, {"url", "thumbnail_url", "width", "height"}),
        (TopoImageMediaCreate, {"url", "thumbnail_url", "width", "height"}),
    ],
)
async def test_create_models_have_no_storage_fields(model, forbidden):
    """The insert payload cannot name a storage object, because it has no field for one.

    This is the guarantee itself, not a sanitising step that a new code path could
    forget to call: a section's URLs only ever come from an upload endpoint, which
    writes a key the uploader owns.
    """
    assert forbidden.isdisjoint(model.model_fields)


async def test_insert_scheme_section_drops_client_supplied_urls(test_user, test_route):
    """Storage URLs sent anyway are ignored rather than stored.

    Otherwise a user could point a section at another user's file and have the
    delete/replace paths remove it from the bucket on their behalf.
    """
    beta = await BetaDocsCoreService.create_beta(BetaCreate(route_id=test_route.id), test_user)

    payload = SectionInsert.model_validate({
        "order": -1,
        "data": {
            "item_type": "scheme",
            "image_url": VICTIM_URL,
            "thumbnail_url": VICTIM_URL,
            "canvas_url": VICTIM_URL,
            "width": 100,
            "height": 100,
            "holds": [],
        },
    })
    inserted = await BetaDocsCoreService.insert_section(str(beta["id"]), payload, test_user)

    assert inserted.image_url == ""
    assert inserted.thumbnail_url is None
    assert inserted.canvas_url is None

    stored = await BetaDocument.get(beta["id"])
    assert stored.items[0].image_url == ""


async def test_insert_media_section_drops_client_supplied_urls(test_user, test_route):
    beta = await BetaDocsCoreService.create_beta(BetaCreate(route_id=test_route.id), test_user)

    payload = SectionInsert.model_validate({
        "order": -1,
        "data": {
            "item_type": "media",
            "content": {
                "media_type": "image",
                "url": VICTIM_URL,
                "thumbnail_url": VICTIM_URL,
                "width": 800,
                "height": 600,
                "alt_text": "kept",
            },
        },
    })
    inserted = await BetaDocsCoreService.insert_section(str(beta["id"]), payload, test_user)

    assert inserted.content.url == ""
    assert inserted.content.thumbnail_url is None
    # alt_text is genuinely the author's to set, so it survives.
    assert inserted.content.alt_text == "kept"


async def test_insert_topo_scheme_section_drops_client_supplied_urls(test_user, db):
    """Same guarantee as the beta scheme test above, for topos."""
    crag = CragDocument(
        name="Test Crag", area="Test Area",
        country_id=PydanticObjectId(), country_name="Testland",
    )
    await crag.insert()
    topo = await ToposCoreService.create_topo(TopoCreate(crag_id=crag.id), test_user)

    payload = TopoSectionInsert.model_validate({
        "order": -1,
        "data": {
            "item_type": "scheme",
            "image_url": VICTIM_URL,
            "thumbnail_url": VICTIM_URL,
            "width": 100,
            "height": 100,
            "lines": [],
        },
    })
    inserted = await ToposCoreService.insert_section(str(topo["id"]), payload, test_user)

    assert inserted.image_url == ""
    assert inserted.thumbnail_url is None

    stored = await TopoDocument.get(topo["id"])
    assert stored.items[0].image_url == ""


async def test_insert_topo_media_section_drops_client_supplied_urls(test_user, db):
    crag = CragDocument(
        name="Test Crag", area="Test Area",
        country_id=PydanticObjectId(), country_name="Testland",
    )
    await crag.insert()
    topo = await ToposCoreService.create_topo(TopoCreate(crag_id=crag.id), test_user)

    payload = TopoSectionInsert.model_validate({
        "order": -1,
        "data": {
            "item_type": "media",
            "content": {
                "media_type": "image",
                "url": VICTIM_URL,
                "thumbnail_url": VICTIM_URL,
                "width": 800,
                "height": 600,
                "alt_text": "kept",
            },
        },
    })
    inserted = await ToposCoreService.insert_section(str(topo["id"]), payload, test_user)

    assert inserted.content.url == ""
    assert inserted.content.thumbnail_url is None
    assert inserted.content.alt_text == "kept"


async def test_user_update_schema_does_not_accept_picture():
    """Avatars are storage-owned; a client-settable `picture` reopens the delete vector."""
    assert "picture" not in UserUpdate.model_fields

    update = UserUpdate(full_name="New Name", picture="http://evil/avatar.png")
    assert "picture" not in update.model_dump(exclude_unset=True)


# --- Chat: every realtime action is scoped to a conversation you belong to -----------

async def _conversation(user_a, user_b) -> Conversation:
    conv = Conversation(
        participants=[user_a.id, user_b.id],
        unread_counts={str(user_a.id): 0, str(user_b.id): 0},
    )
    await conv.insert()
    return conv


async def test_mark_messages_as_read_rejects_non_participant(test_user, other_user, db):
    conv = await _conversation(test_user, other_user)
    outsider_id = PydanticObjectId()

    with pytest.raises(HTTPException) as exc_info:
        await ChatService.mark_messages_as_read(conv.id, outsider_id)
    assert exc_info.value.status_code == 403


async def test_resolve_counterpart_returns_the_other_participant(test_user, other_user):
    conv = await _conversation(test_user, other_user)

    assert await ChatService.resolve_counterpart(conv.id, test_user.id) == other_user.id
    assert await ChatService.resolve_counterpart(conv.id, other_user.id) == test_user.id


async def test_resolve_counterpart_rejects_non_participant(test_user, other_user):
    """The websocket derives the recipient from here, so an outsider must not get one —
    otherwise they could have the server deliver messages to any account they name."""
    conv = await _conversation(test_user, other_user)

    with pytest.raises(HTTPException) as exc_info:
        await ChatService.resolve_counterpart(conv.id, PydanticObjectId())
    assert exc_info.value.status_code == 403


# --- Pagination is bounded ----------------------------------------------------------

@pytest.mark.parametrize(
    "query",
    ["?limit=100000", "?page=0", "?page=-1", "?limit=0"],
)
async def test_listing_rejects_out_of_range_pagination(auth_client, query):
    response = await auth_client.get(f"/v1/betadocs/my/list{query}")
    assert response.status_code == 422


async def test_listing_accepts_pagination_within_bounds(auth_client):
    response = await auth_client.get("/v1/betadocs/my/list?page=1&limit=20")
    assert response.status_code == 200


@pytest.mark.parametrize(
    "endpoint",
    [
        "/v1/betadocs/my/list",
        "/v1/betadocs/my/liked",
        f"/v1/betadocs/route/{PydanticObjectId()}",
        f"/v1/betadocs/user/{PydanticObjectId()}",
    ],
)
async def test_every_listing_endpoint_is_bounded(auth_client, endpoint):
    """No listing endpoint may offer an unpaginated escape hatch.

    `/route/{id}` used to treat limit=0 as "return every beta for this route", which
    left one collection scan reachable after the others had been capped.
    """
    assert (await auth_client.get(f"{endpoint}?limit=0")).status_code == 422
    assert (await auth_client.get(f"{endpoint}?limit={MAX_PAGE_SIZE + 1}")).status_code == 422
    assert (await auth_client.get(f"{endpoint}?limit={MAX_PAGE_SIZE}")).status_code == 200


async def test_complete_set_endpoints_are_capped(test_superuser, db):
    """Endpoints that deliberately return a whole set still may not scan without bound.

    They exist because a consumer needs completeness — the explore map plots one marker
    per crag, the topo viewer resolves scheme lines against every route in the crag — so
    they take a server-side ceiling rather than a caller-supplied limit.
    """
    from app.services.routebase import RoutebaseService

    crag = CragDocument(
        name="Big Wall", area="Test Area",
        country_id=PydanticObjectId(), country_name="Testland",
    )
    await crag.insert()

    over_the_cap = MAX_COMPLETE_SET + 25
    await RouteDocument.insert_many([
        RouteDocument(
            name=f"Route {i:05d}", grade="6a", crag_id=crag.id,
            crag_name=crag.name, type=RouteType.LEAD,
        )
        for i in range(over_the_cap)
    ])

    routes = await RoutebaseService.fetch_routes_by_crag(str(crag.id))
    assert len(routes) == MAX_COMPLETE_SET


async def test_crags_by_country_are_capped(db):
    """Same guarantee, for the explore map's per-country fetch — the case this
    test class's own docstring names as the reason the cap exists."""
    from app.services.routebase import RoutebaseService

    country_id = PydanticObjectId()
    over_the_cap = MAX_COMPLETE_SET + 25
    await CragDocument.insert_many([
        CragDocument(
            name=f"Crag {i:05d}", area="Test Area",
            country_id=country_id, country_name="Testland",
        )
        for i in range(over_the_cap)
    ])

    crags = await RoutebaseService.fetch_crags_by_country(str(country_id))
    assert len(crags) == MAX_COMPLETE_SET


async def test_user_conversations_are_capped(test_user, db):
    """Same guarantee, for the chat sidebar's full-thread-list fetch."""
    over_the_cap = MAX_COMPLETE_SET + 25
    await Conversation.insert_many([
        Conversation(
            participants=[test_user.id, PydanticObjectId()],
            unread_counts={},
        )
        for _ in range(over_the_cap)
    ])

    conversations = await ChatService.get_user_conversations(test_user.id)
    assert len(conversations) == MAX_COMPLETE_SET


# --- Cascading deletes leave nothing orphaned ---------------------------------------

async def test_delete_crag_also_removes_its_topos(test_superuser, db):
    """Covers the full cascade: a crag delete also removes its routes' betas, not just
    the routes and the crag's own topos — delete_crag walks all three."""
    from app.services.routebase import RoutebaseService

    crag = CragDocument(
        name="Cascade Crag",
        area="Test Area",
        country_id=PydanticObjectId(),
        country_name="Testland",
    )
    await crag.insert()

    route = RouteDocument(
        name="Cascade Route",
        grade="6a",
        crag_id=crag.id,
        crag_name=crag.name,
        type=RouteType.LEAD,
    )
    await route.insert()

    topo = TopoDocument(
        name="Cascade Topo",
        crag_id=crag.id,
        author_id=test_superuser.id,
        author_name=test_superuser.full_name,
    )
    await topo.insert()

    beta = BetaDocument(
        name="Cascade Beta",
        route_id=route.id,
        author_id=test_superuser.id,
        author_name=test_superuser.full_name,
    )
    await beta.insert()

    await RoutebaseService.delete_crag(str(crag.id), test_superuser)

    assert await CragDocument.get(crag.id) is None
    assert await RouteDocument.get(route.id) is None
    assert await TopoDocument.get(topo.id) is None
    assert await BetaDocument.get(beta.id) is None
