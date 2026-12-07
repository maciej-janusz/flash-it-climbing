"""The document save path shared by BetaDocs and Topos: client-side optimistic
concurrency (If-Match / ETag), idempotent section create/delete, name updates that
don't clobber concurrent writes, and route tag stats that follow topo line changes."""
import uuid
from collections import Counter
from unittest.mock import AsyncMock, patch

import pytest
import pytest_asyncio
from beanie import PydanticObjectId
from fastapi import HTTPException

from app.models.betadocs import BetaDocument
from app.models.routebase import CragDocument, RouteDocument
from app.models.topos import TopoDocument
from app.schemas.betadocs import BetaCreate, BetaSetName, RouteDescCreate, SectionInsert
from app.schemas.topos import TopoCreate, TopoLine, TopoRouteMetadata, TopoSchemeCreate
from app.schemas.topos import SectionInsert as TopoSectionInsert, SectionDelete as TopoSectionDelete
from app.services.betadocs import BetaDocsCoreService
from app.services.betadocs.likes import BetaDocsLikesService
from app.services.doc_versioning import parse_if_match
from app.services.topos import ToposCoreService, ToposSchemeService

pytestmark = pytest.mark.asyncio


@pytest_asyncio.fixture()
async def test_crag(db):
    crag = CragDocument(name="Test Crag", area="Test Area", country_id=PydanticObjectId(), country_name="Testland")
    await crag.insert()
    return crag


async def _create_beta(user, route) -> str:
    beta = await BetaDocsCoreService.create_beta(BetaCreate(route_id=route.id), user)
    return str(beta["id"])


def _error(response) -> str:
    return response.json()["detail"][0]["msg"]


async def _add_desc(client, beta_id: str, headers=None, item_id=None):
    item_id = item_id or str(uuid.uuid4())
    return item_id, await client.post(
        f"/v1/betadocs/section/{beta_id}",
        json={"insert_at": -1, "data": {"item_type": "desc", "id": item_id, "description": "hi"}},
        headers=headers or {},
    )


# --- If-Match / ETag -----------------------------------------------------------------

async def test_parse_if_match_accepts_plain_quoted_and_weak():
    assert parse_if_match("3") == 3
    assert parse_if_match('"3"') == 3
    assert parse_if_match('W/"3"') == 3
    with pytest.raises(ValueError):
        parse_if_match('"abc"')
    with pytest.raises(ValueError):
        parse_if_match("-1")


async def test_get_exposes_version(auth_client, test_user, test_route):
    beta_id = await _create_beta(test_user, test_route)
    response = await auth_client.get(f"/v1/betadocs/beta/{beta_id}")
    assert response.json()["version"] == 0


async def test_write_with_current_version_returns_new_version(auth_client, test_user, test_route):
    beta_id = await _create_beta(test_user, test_route)

    _, response = await _add_desc(auth_client, beta_id, headers={"If-Match": '"0"'})
    assert response.status_code == 200
    assert response.headers["etag"] == '"1"'

    response = await auth_client.put(f"/v1/betadocs/name/{beta_id}", json={"name": "Renamed"}, headers={"If-Match": '"1"'})
    assert response.status_code == 204
    assert response.headers["etag"] == '"2"'


async def test_write_with_stale_version_is_rejected(auth_client, test_user, test_route):
    beta_id = await _create_beta(test_user, test_route)
    # Another device changes the document; this client still believes it is at version 0.
    await _add_desc(auth_client, beta_id)

    _, response = await _add_desc(auth_client, beta_id, headers={"If-Match": '"0"'})
    assert response.status_code == 409
    assert _error(response) == "DOCUMENT_VERSION_CONFLICT"
    assert "etag" not in response.headers

    beta = await BetaDocument.get(PydanticObjectId(beta_id))
    assert len(beta.items) == 1
    assert beta.version == 1


async def test_write_without_if_match_still_works(auth_client, test_user, test_route):
    beta_id = await _create_beta(test_user, test_route)
    _, response = await _add_desc(auth_client, beta_id)
    assert response.status_code == 200
    assert response.headers["etag"] == '"1"'


async def test_malformed_if_match_is_rejected(auth_client, test_user, test_route):
    beta_id = await _create_beta(test_user, test_route)
    _, response = await _add_desc(auth_client, beta_id, headers={"If-Match": "nope"})
    assert response.status_code == 400
    assert _error(response) == "INVALID_IF_MATCH"


async def test_stale_upload_is_rejected_before_uploading(auth_client, test_user, test_route):
    beta_id = await _create_beta(test_user, test_route)
    item_id = str(uuid.uuid4())
    await auth_client.post(
        f"/v1/betadocs/section/{beta_id}",
        json={"insert_at": -1, "data": {"item_type": "scheme", "id": item_id}},
    )

    with patch("app.services.betadocs.scheme.StorageService.upload_image_and_thumbnail", new=AsyncMock()) as upload:
        response = await auth_client.put(
            f"/v1/betadocs/{beta_id}/section/{item_id}/image",
            files={"file": ("a.png", b"not-really-a-png", "image/png")},
            headers={"If-Match": '"0"'},
        )
    assert response.status_code == 409
    upload.assert_not_called()


# --- Name updates ---------------------------------------------------------------------

async def test_rename_does_not_clobber_concurrent_writes(test_user, other_user, test_route):
    beta_id = await _create_beta(test_user, test_route)
    stale = await BetaDocument.get(PydanticObjectId(beta_id))

    # While the rename request holds its (now stale) copy, a like and an edit land.
    await BetaDocsLikesService.like_beta(beta_id, other_user)
    await BetaDocsCoreService.insert_section(beta_id, SectionInsert(data=RouteDescCreate(description="x")), test_user)

    with patch.object(BetaDocsCoreService, "get_authorized_beta", new=AsyncMock(return_value=stale)):
        # Without If-Match, the stale copy's own version is the expected one, so the
        # rename is refused rather than writing anything back.
        with pytest.raises(HTTPException) as exc:
            await BetaDocsCoreService.update_name(beta_id, BetaSetName(name="Renamed"), test_user)
    assert exc.value.status_code == 409

    await BetaDocsCoreService.update_name(beta_id, BetaSetName(name="Renamed"), test_user)
    beta = await BetaDocument.get(PydanticObjectId(beta_id))
    assert beta.name == "Renamed"
    assert beta.likes_count == 1
    assert len(beta.items) == 1


async def test_rename_to_taken_name_is_a_validation_error(test_user, test_route):
    first = await _create_beta(test_user, test_route)
    second = await _create_beta(test_user, test_route)
    taken = (await BetaDocument.get(PydanticObjectId(first))).name

    with pytest.raises(HTTPException) as exc:
        await BetaDocsCoreService.update_name(second, BetaSetName(name=taken), test_user)
    assert exc.value.status_code == 400
    assert exc.value.detail == "BETA_NAME_ALREADY_EXISTS"


# --- Idempotent create / delete --------------------------------------------------------

async def test_retried_section_create_returns_the_stored_section(auth_client, test_user, test_route):
    beta_id = await _create_beta(test_user, test_route)
    item_id, first = await _add_desc(auth_client, beta_id, headers={"If-Match": '"0"'})
    assert first.status_code == 200

    # The first response was "lost": the client retries with the version it still has.
    _, retry = await _add_desc(auth_client, beta_id, headers={"If-Match": '"0"'}, item_id=item_id)
    assert retry.status_code == 200
    assert retry.json()["id"] == item_id
    assert retry.headers["etag"] == '"1"'

    beta = await BetaDocument.get(PydanticObjectId(beta_id))
    assert [i.id for i in beta.items] == [item_id]
    assert beta.version == 1


async def test_section_create_with_id_of_other_type_conflicts(auth_client, test_user, test_route):
    beta_id = await _create_beta(test_user, test_route)
    item_id, _ = await _add_desc(auth_client, beta_id)
    response = await auth_client.post(
        f"/v1/betadocs/section/{beta_id}",
        json={"insert_at": -1, "data": {"item_type": "scheme", "id": item_id}},
    )
    assert response.status_code == 409
    assert _error(response) == "ITEM_ID_CONFLICT"


async def test_retried_section_delete_succeeds(auth_client, test_user, test_route):
    beta_id = await _create_beta(test_user, test_route)
    item_id, _ = await _add_desc(auth_client, beta_id)

    first = await auth_client.request("DELETE", f"/v1/betadocs/section/{beta_id}", json={"item_id": item_id}, headers={"If-Match": '"1"'})
    assert first.status_code == 204
    assert first.headers["etag"] == '"2"'

    retry = await auth_client.request("DELETE", f"/v1/betadocs/section/{beta_id}", json={"item_id": item_id}, headers={"If-Match": '"1"'})
    assert retry.status_code == 204
    assert retry.headers["etag"] == '"2"'


async def test_topo_section_create_and_delete_are_idempotent(test_user, test_crag):
    topo_id = str((await ToposCoreService.create_topo(TopoCreate(crag_id=test_crag.id), test_user))["id"])
    item_id = str(uuid.uuid4())
    payload = TopoSectionInsert(data=TopoSchemeCreate(id=item_id))

    await ToposCoreService.insert_section(topo_id, payload, test_user)
    again = await ToposCoreService.insert_section(topo_id, payload, test_user)
    assert again.id == item_id

    await ToposCoreService.delete_section(topo_id, TopoSectionDelete(item_id=item_id), test_user)
    await ToposCoreService.delete_section(topo_id, TopoSectionDelete(item_id=item_id), test_user)
    topo = await TopoDocument.get(PydanticObjectId(topo_id))
    assert topo.items == []
    assert topo.version == 2


async def test_superuser_can_edit_any_topo(test_user, test_superuser, test_crag):
    topo_id = str((await ToposCoreService.create_topo(TopoCreate(crag_id=test_crag.id), test_user))["id"])
    await ToposCoreService.insert_section(topo_id, TopoSectionInsert(data=TopoSchemeCreate()), test_superuser)
    topo = await TopoDocument.get(PydanticObjectId(topo_id))
    assert len(topo.items) == 1


# --- Topo line tag stats ---------------------------------------------------------------

async def _topo_with_tagged_line(user, crag, route):
    topo_id = str((await ToposCoreService.create_topo(TopoCreate(crag_id=crag.id), user))["id"])
    item_id = str(uuid.uuid4())
    line = TopoLine(route_id=route.id, metadata=TopoRouteMetadata(formations=["slab"], styles=["crimp"]))
    await ToposCoreService.insert_section(topo_id, TopoSectionInsert(data=TopoSchemeCreate(id=item_id)), user)
    await ToposSchemeService.update_scheme_lines(topo_id, item_id, [line], user)
    return topo_id, item_id, line


async def _route_stats(route) -> dict:
    stats = (await RouteDocument.get(route.id)).tag_stats
    return {tag: count for tag, count in stats.items() if count}


async def test_replacing_lines_moves_tag_stats(test_user, test_crag, test_route):
    topo_id, item_id, _ = await _topo_with_tagged_line(test_user, test_crag, test_route)
    assert await _route_stats(test_route) == {"slab": 1, "crimp": 1}

    await ToposSchemeService.update_scheme_lines(topo_id, item_id, [], test_user)
    assert await _route_stats(test_route) == {}


async def test_rejected_line_metadata_update_leaves_tag_stats_alone(test_user, test_crag, test_route):
    topo_id, item_id, line = await _topo_with_tagged_line(test_user, test_crag, test_route)

    with patch.object(ToposSchemeService, "commit", new=AsyncMock(side_effect=HTTPException(status_code=409, detail="DOCUMENT_VERSION_CONFLICT"))):
        with pytest.raises(HTTPException):
            await ToposSchemeService.update_scheme_line_metadata(topo_id, item_id, line.id, {"formations": ["roof"], "styles": []}, test_user)
    assert await _route_stats(test_route) == {"slab": 1, "crimp": 1}

    await ToposSchemeService.update_scheme_line_metadata(topo_id, item_id, line.id, {"formations": ["roof"], "styles": []}, test_user)
    assert await _route_stats(test_route) == {"roof": 1}


async def test_deleting_scheme_section_removes_its_tags(test_user, test_crag, test_route):
    topo_id, item_id, _ = await _topo_with_tagged_line(test_user, test_crag, test_route)
    await ToposCoreService.delete_section(topo_id, TopoSectionDelete(item_id=item_id), test_user)
    assert await _route_stats(test_route) == {}


async def test_deleting_topo_removes_its_tags(test_user, test_crag, test_route):
    topo_id, _, _ = await _topo_with_tagged_line(test_user, test_crag, test_route)
    await ToposCoreService.delete_topo(topo_id, test_user)
    assert await _route_stats(test_route) == {}


async def test_cross_origin_editor_can_send_if_match_and_read_etag(auth_client, test_user, test_route):
    from app.core.config import get_settings
    origin = get_settings().cors_origins[0]
    beta_id = await _create_beta(test_user, test_route)

    preflight = await auth_client.options(
        f"/v1/betadocs/section/{beta_id}",
        headers={"Origin": origin, "Access-Control-Request-Method": "POST", "Access-Control-Request-Headers": "if-match,content-type"},
    )
    assert preflight.status_code == 200
    assert "if-match" in preflight.headers["access-control-allow-headers"].lower()

    _, response = await _add_desc(auth_client, beta_id, headers={"If-Match": '"0"', "Origin": origin})
    assert response.headers["etag"] == '"1"'
    assert "etag" in response.headers["access-control-expose-headers"].lower()
