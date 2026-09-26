import pytest
from fastapi import HTTPException
from app.services.betadocs import BetaDocsCoreService, BetaDocsTextService
from app.models.betadocs import BetaDocument
from app.schemas.betadocs import (
    BetaCreate,
    SectionInsert,
    SectionDelete,
    SectionReorder,
    BetaSetName,
    RouteScheme,
    RouteDesc,
    RouteMedia,
    ImageMedia,
    UpdateText,
)

pytestmark = pytest.mark.asyncio

async def test_create_beta(test_user, test_route):
    payload = BetaCreate(route_id=test_route.id)
    beta_data = await BetaDocsCoreService.create_beta(payload, test_user)
    
    assert beta_data["name"] == f"{test_route.name} {test_route.grade} by {test_user.full_name}"
    assert beta_data["route"] == test_route.name

    db_beta = await BetaDocument.get(beta_data["id"])
    assert db_beta is not None
    assert db_beta.name == f"{test_route.name} {test_route.grade} by {test_user.full_name}"
    assert db_beta.author_id == test_user.id

async def test_get_beta(test_user, test_route):
    payload = BetaCreate(route_id=test_route.id)
    beta_data = await BetaDocsCoreService.create_beta(payload, test_user)
    
    beta = await BetaDocsCoreService.get_beta(str(beta_data["id"]))
    assert beta["name"] == f"{test_route.name} {test_route.grade} by {test_user.full_name}"
    assert len(beta["items"]) == 0

async def test_get_beta_not_found():
    from beanie import PydanticObjectId
    with pytest.raises(HTTPException) as exc_info:
        await BetaDocsCoreService.get_beta(str(PydanticObjectId()))
    assert exc_info.value.status_code == 404

async def test_delete_beta(test_user, test_route, other_user):
    payload = BetaCreate(route_id=test_route.id)
    beta_data = await BetaDocsCoreService.create_beta(payload, test_user)
    beta_id_str = str(beta_data["id"])
    
    with pytest.raises(HTTPException) as exc_info:
        await BetaDocsCoreService.delete_beta(beta_id_str, other_user)
    assert exc_info.value.status_code == 403
    
    await BetaDocsCoreService.delete_beta(beta_id_str, test_user)
    
    db_beta = await BetaDocument.get(beta_data["id"])
    assert db_beta is None

async def test_update_name(test_user, test_route, other_user):
    payload = BetaCreate(route_id=test_route.id)
    beta_data = await BetaDocsCoreService.create_beta(payload, test_user)
    beta_id_str = str(beta_data["id"])
    
    with pytest.raises(HTTPException) as exc_info:
        await BetaDocsCoreService.update_name(beta_id_str, BetaSetName(name="New Name"), other_user)
    assert exc_info.value.status_code == 403
    
    await BetaDocsCoreService.update_name(beta_id_str, BetaSetName(name="New Name"), test_user)
    db_beta = await BetaDocument.get(beta_data["id"])
    assert db_beta.name == "New Name"

async def test_insert_and_delete_section(test_user, test_route):
    payload = BetaCreate(route_id=test_route.id)
    beta_data = await BetaDocsCoreService.create_beta(payload, test_user)
    beta_id_str = str(beta_data["id"])
    
    desc_item = RouteDesc(description="Start on the jug")
    await BetaDocsCoreService.insert_section(beta_id_str, SectionInsert(insert_at=-1, data=desc_item), test_user)

    scheme_item = RouteScheme(image_url="http://scheme.png", height=100, width=200, holds=[])
    await BetaDocsCoreService.insert_section(beta_id_str, SectionInsert(insert_at=0, data=scheme_item), test_user)

    db_beta = await BetaDocument.get(beta_data["id"])
    assert len(db_beta.items) == 2
    assert isinstance(db_beta.items[0], RouteScheme)
    assert isinstance(db_beta.items[1], RouteDesc)
    assert [item.order for item in db_beta.items] == [0, 1]

    with pytest.raises(HTTPException) as exc_info:
        await BetaDocsCoreService.insert_section(beta_id_str, SectionInsert(insert_at=5, data=RouteDesc(description="out of range")), test_user)
    assert exc_info.value.status_code == 400

    await BetaDocsCoreService.delete_section(beta_id_str, SectionDelete(item_id=db_beta.items[0].id), test_user)
    db_beta = await BetaDocument.get(beta_data["id"])
    assert len(db_beta.items) == 1
    assert isinstance(db_beta.items[0], RouteDesc)
    assert db_beta.items[0].order == 0

async def test_reorder_section(test_user, test_route):
    payload = BetaCreate(route_id=test_route.id)
    beta_data = await BetaDocsCoreService.create_beta(payload, test_user)
    beta_id_str = str(beta_data["id"])

    first = await BetaDocsCoreService.insert_section(beta_id_str, SectionInsert(insert_at=-1, data=RouteDesc(description="first")), test_user)
    second = await BetaDocsCoreService.insert_section(beta_id_str, SectionInsert(insert_at=-1, data=RouteDesc(description="second")), test_user)

    # A mention elsewhere in the document links to a section by its id — reordering
    # must never change what id a section is known by, only its position.
    await BetaDocsCoreService.reorder_section(beta_id_str, SectionReorder(ordered_ids=[second.id, first.id]), test_user)

    db_beta = await BetaDocument.get(beta_data["id"])
    assert [item.id for item in db_beta.items] == [second.id, first.id]
    assert [item.order for item in db_beta.items] == [0, 1]

    with pytest.raises(HTTPException) as exc_info:
        # Not a permutation of the current items — must be rejected, not silently applied.
        await BetaDocsCoreService.reorder_section(beta_id_str, SectionReorder(ordered_ids=[first.id]), test_user)
    assert exc_info.value.status_code == 400

async def test_concurrent_edits_do_not_silently_overwrite_each_other(test_user, test_route):
    """Every mutation path — not just insert/delete/reorder — now goes through the same
    version-CAS commit, so a stale in-memory copy can no longer silently clobber a
    concurrent write; it gets a 409 instead."""
    payload = BetaCreate(route_id=test_route.id)
    beta_data = await BetaDocsCoreService.create_beta(payload, test_user)
    beta_id_str = str(beta_data["id"])

    desc = await BetaDocsCoreService.insert_section(beta_id_str, SectionInsert(insert_at=-1, data=RouteDesc(description="start")), test_user)

    # Two independent in-memory copies of the same document, as two concurrent requests would have.
    beta_a = await BetaDocument.get(beta_data["id"])
    beta_b = await BetaDocument.get(beta_data["id"])
    assert beta_a.version == beta_b.version

    await BetaDocsTextService.update_text(beta_id_str, desc.id, UpdateText(description="edited by A"), test_user)

    with pytest.raises(HTTPException) as exc_info:
        item = BetaDocsTextService.get_section(beta_b, desc.id, RouteDesc)
        item.description = "edited by B"
        await BetaDocsTextService.commit(beta_b)
    assert exc_info.value.status_code == 409

    db_beta = await BetaDocument.get(beta_data["id"])
    assert db_beta.items[0].description == "edited by A"

async def test_delete_beta_atomic_cleanup(test_user, test_route):
    from unittest.mock import patch
    payload = BetaCreate(route_id=test_route.id)
    beta_data = await BetaDocsCoreService.create_beta(payload, test_user)
    beta_id_str = str(beta_data["id"])
    
    scheme_item = RouteScheme(image_url="", canvas_url=None, height=0, width=0, holds=[])
    await BetaDocsCoreService.insert_section(beta_id_str, SectionInsert(insert_at=-1, data=scheme_item), test_user)

    # insert_section deliberately refuses client-supplied storage URLs, so stand in for
    # the upload endpoints and attach the URLs the way they really get set.
    db_beta = await BetaDocument.get(beta_data["id"])
    db_beta.items[0].image_url = "http://s3/scheme.png"
    db_beta.items[0].canvas_url = "http://s3/canvas.png"
    db_beta.items[0].width = 200
    db_beta.items[0].height = 100
    await db_beta.save()


    with patch("app.services.betadocs.core.StorageService.delete_file") as mock_delete:
        await BetaDocsCoreService.delete_beta(beta_id_str, test_user)
        
        db_beta = await BetaDocument.get(beta_data["id"])
        assert db_beta is None
        
        mock_delete.assert_any_call("http://s3/scheme.png")
        mock_delete.assert_any_call("http://s3/canvas.png")
        assert mock_delete.call_count == 2
