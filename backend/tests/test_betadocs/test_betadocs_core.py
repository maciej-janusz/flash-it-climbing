import pytest
from fastapi import HTTPException
from app.services.betadocs import BetaDocsCoreService
from app.models.betadocs import BetaDocument
from app.schemas.betadocs import (
    BetaCreate,
    SectionInsert,
    SectionDelete,
    BetaSetName,
    RouteScheme,
    RouteDesc,
    RouteMedia,
    ImageMedia,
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
    await BetaDocsCoreService.insert_section(beta_id_str, SectionInsert(order=-1, data=desc_item), test_user)
    
    scheme_item = RouteScheme(image_url="http://scheme.png", height=100, width=200, holds=[])
    await BetaDocsCoreService.insert_section(beta_id_str, SectionInsert(order=0, data=scheme_item), test_user)
    
    db_beta = await BetaDocument.get(beta_data["id"])
    assert len(db_beta.items) == 2
    assert isinstance(db_beta.items[0], RouteScheme)
    assert isinstance(db_beta.items[1], RouteDesc)
    
    with pytest.raises(HTTPException) as exc_info:
        await BetaDocsCoreService.insert_section(beta_id_str, SectionInsert(order=5, data=desc_item), test_user)
    assert exc_info.value.status_code == 400
    
    await BetaDocsCoreService.delete_section(beta_id_str, SectionDelete(order=0), test_user)
    db_beta = await BetaDocument.get(beta_data["id"])
    assert len(db_beta.items) == 1
    assert isinstance(db_beta.items[0], RouteDesc)

async def test_delete_beta_atomic_cleanup(test_user, test_route):
    from unittest.mock import patch
    payload = BetaCreate(route_id=test_route.id)
    beta_data = await BetaDocsCoreService.create_beta(payload, test_user)
    beta_id_str = str(beta_data["id"])
    
    scheme_item = RouteScheme(image_url="", canvas_url=None, height=0, width=0, holds=[])
    await BetaDocsCoreService.insert_section(beta_id_str, SectionInsert(order=-1, data=scheme_item), test_user)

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
