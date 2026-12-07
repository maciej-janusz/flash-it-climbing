"""Real interleavings of concurrent document writes, not sequential simulations.

Each test forces the interleaving it is about deterministically: a barrier makes both
requests finish their read before either writes, or an event parks one request mid-way
while the other runs. A plain `asyncio.gather` would usually run them back to back and
prove nothing.
"""
import asyncio
import uuid
from unittest.mock import patch

import pytest
import pytest_asyncio
from beanie import PydanticObjectId
from fastapi import HTTPException

from app.models.betadocs import BetaDocument
from app.models.routebase import CragDocument, RouteDocument
from app.schemas.betadocs import BetaCreate, BetaSetName, ImageMediaCreate, RouteDescCreate, RouteMediaCreate, SectionInsert, UpdateText
from app.schemas.topos import TopoCreate, TopoLine, TopoRouteMetadata, TopoSchemeCreate
from app.schemas.topos import SectionInsert as TopoSectionInsert
from app.services.betadocs import BetaDocsCoreService, BetaDocsMediaService, BetaDocsTextService
from app.services.betadocs.likes import BetaDocsLikesService
from app.services.topos import ToposCoreService, ToposSchemeService

pytestmark = pytest.mark.asyncio

TIMEOUT = 5


def reading_together(service, method: str, parties: int = 2):
    """Patches `service.method` (the document read) so `parties` concurrent requests all
    complete their read before any of them goes on to write."""
    original = getattr(service, method)
    barrier = asyncio.Barrier(parties)

    async def read_then_wait(*args, **kwargs):
        doc = await original(*args, **kwargs)
        await barrier.wait()
        return doc

    return patch.object(service, method, new=read_then_wait)


async def run_concurrently(*coros):
    return await asyncio.wait_for(asyncio.gather(*coros, return_exceptions=True), TIMEOUT)


def conflicts(results) -> list:
    return [r for r in results if isinstance(r, HTTPException) and r.status_code == 409]


@pytest_asyncio.fixture()
async def beta_with_two_sections(test_user, test_route):
    beta = await BetaDocsCoreService.create_beta(BetaCreate(route_id=test_route.id), test_user)
    beta_id = str(beta["id"])
    first = await BetaDocsCoreService.insert_section(beta_id, SectionInsert(data=RouteDescCreate(description="a")), test_user)
    second = await BetaDocsCoreService.insert_section(beta_id, SectionInsert(data=RouteDescCreate(description="b")), test_user)
    return beta_id, first.id, second.id


async def test_two_writes_reading_the_same_version_cannot_both_land(test_user, beta_with_two_sections):
    """Before versioned writes, both would write their full `items` copy and the second
    would silently drop the first one's edit."""
    beta_id, first_id, second_id = beta_with_two_sections
    before = await BetaDocument.get(PydanticObjectId(beta_id))

    with reading_together(BetaDocsTextService, "get_authorized_beta"):
        results = await run_concurrently(
            BetaDocsTextService.update_text(beta_id, first_id, UpdateText(description="A"), test_user),
            BetaDocsTextService.update_text(beta_id, second_id, UpdateText(description="B"), test_user),
        )

    assert len(conflicts(results)) == 1
    after = await BetaDocument.get(PydanticObjectId(beta_id))
    assert after.version == before.version + 1
    # Exactly the winner's edit is stored, the loser's not even partially.
    texts = [i.description for i in after.items]
    assert texts in (["A", "b"], ["a", "B"])


async def test_rename_racing_a_like_keeps_both(test_user, other_user, beta_with_two_sections):
    """The rename's full-document save() used to write back the likes_count it had read,
    erasing a like that landed in between. Likes don't bump the version, so this is not
    a conflict: both must simply survive."""
    beta_id, _, _ = beta_with_two_sections
    read_done, like_done = asyncio.Event(), asyncio.Event()
    original = BetaDocsCoreService.get_authorized_beta

    async def read_then_let_the_like_in(*args, **kwargs):
        doc = await original(*args, **kwargs)
        read_done.set()
        await like_done.wait()
        return doc

    async def like():
        await read_done.wait()
        await BetaDocsLikesService.like_beta(beta_id, other_user)
        like_done.set()

    with patch.object(BetaDocsCoreService, "get_authorized_beta", new=read_then_let_the_like_in):
        results = await run_concurrently(
            BetaDocsCoreService.update_name(beta_id, BetaSetName(name="Renamed"), test_user),
            like(),
        )

    assert results == [None, None]
    beta = await BetaDocument.get(PydanticObjectId(beta_id))
    assert beta.name == "Renamed"
    assert beta.likes_count == 1
    assert [i.description for i in beta.items] == ["a", "b"]


async def test_edit_landing_during_a_slow_upload_is_kept(test_user, beta_with_two_sections):
    """The upload used to run between the read and the write of one snapshot, so any edit
    landing meanwhile turned the upload into a 409 (or, before versioning, was overwritten).
    Now the document is re-read after the upload."""
    beta_id, first_id, _ = beta_with_two_sections
    media = await BetaDocsCoreService.insert_section(
        beta_id, SectionInsert(data=RouteMediaCreate(content=ImageMediaCreate())), test_user
    )
    upload_started, release_upload = asyncio.Event(), asyncio.Event()

    async def slow_upload(file, folder):
        upload_started.set()
        await release_upload.wait()
        return "http://storage/new.png", "http://storage/new_thumb.png", 10, 10

    async def edit_while_uploading():
        await upload_started.wait()
        await BetaDocsTextService.update_text(beta_id, first_id, UpdateText(description="edited meanwhile"), test_user)
        release_upload.set()

    with patch("app.services.betadocs.media.StorageService.upload_image_and_thumbnail", new=slow_upload):
        results = await run_concurrently(
            BetaDocsMediaService.update_media_image(beta_id, media.id, None, "", test_user),
            edit_while_uploading(),
        )

    assert not any(isinstance(r, Exception) for r in results), results
    beta = await BetaDocument.get(PydanticObjectId(beta_id))
    by_id = {i.id: i for i in beta.items}
    assert by_id[first_id].description == "edited meanwhile"
    assert by_id[media.id].content.url == "http://storage/new.png"


async def test_losing_line_metadata_write_does_not_move_tag_stats(test_user, test_route):
    """Tag stats used to be moved before the commit, so the request that lost the race
    still changed them."""
    crag = CragDocument(name="Crag", area="Area", country_id=PydanticObjectId(), country_name="Testland")
    await crag.insert()
    topo_id = str((await ToposCoreService.create_topo(TopoCreate(crag_id=crag.id), test_user))["id"])
    item_id = str(uuid.uuid4())
    lines = [TopoLine(route_id=test_route.id), TopoLine(route_id=test_route.id)]
    await ToposCoreService.insert_section(topo_id, TopoSectionInsert(data=TopoSchemeCreate(id=item_id, lines=lines)), test_user)

    with reading_together(ToposSchemeService, "get_authorized_topo"):
        results = await run_concurrently(
            ToposSchemeService.update_scheme_line_metadata(topo_id, item_id, lines[0].id, {"formations": ["slab"]}, test_user),
            ToposSchemeService.update_scheme_line_metadata(topo_id, item_id, lines[1].id, {"formations": ["roof"]}, test_user),
        )

    assert len(conflicts(results)) == 1
    winner = "slab" if results[0] is None else "roof"
    stats = {tag: n for tag, n in (await RouteDocument.get(test_route.id)).tag_stats.items() if n}
    assert stats == {winner: 1}
