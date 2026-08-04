import pytest
from httpx import AsyncClient
from app.models.routebase import CragDocument, RouteDocument, CountryDocument, CragLocationHistory
from app.models.betadocs import BetaDocument
from app.models.users import UserDocument
from beanie import PydanticObjectId
from app.schemas.routebase import RouteType

@pytest.mark.asyncio
async def test_create_crag(auth_client: AsyncClient):
    country = CountryDocument(name="Test Country", flag="🇵🇱")
    await country.insert()
    
    data = {
        "name": "Test Crag",
        "description": "A nice test crag",
        "area": "Test Area",
        "country_id": str(country.id),
        "country_name": "Test Country",
        "location": {"type": "Point", "coordinates": [10.0, 20.0]},
    }
    response = await auth_client.post("/v1/routebase/crag", json=data)
    assert response.status_code == 200
    res_data = response.json()
    assert res_data["name"] == "Test Crag"
    assert "_id" in res_data
    
    # Verify in DB
    crag = await CragDocument.get(res_data["_id"])
    assert crag is not None

@pytest.mark.asyncio
async def test_create_route(auth_client: AsyncClient):
    # Create crag first
    crag = CragDocument(
        name="Crag for Route", 
        area="Test Area",
        country_id=PydanticObjectId(),
        country_name="Test Country",
        location={"type": "Point", "coordinates": [0,0]}
    )
    await crag.insert()
    
    data = {
        "name": "Test Route",
        "grade": "7a",
        "crag_id": str(crag.id),
        "crag_name": crag.name,
        "type": "lead"
    }
    response = await auth_client.post("/v1/routebase/route", json=data)
    assert response.status_code == 200
    res_data = response.json()
    assert res_data["name"] == "Test Route"
    assert "_id" in res_data
    
    # Verify in DB
    route = await RouteDocument.get(res_data["_id"])
    assert route is not None

@pytest.mark.asyncio
async def test_create_boulder_route(auth_client: AsyncClient):
    crag = CragDocument(
        name="Crag for Boulder Route", 
        area="Boulder Area",
        country_id=PydanticObjectId(),
        country_name="Test Country",
        location={"type": "Point", "coordinates": [0,0]}
    )
    await crag.insert()
    
    data = {
        "name": "Test Boulder",
        "grade": "7A+",
        "crag_id": str(crag.id),
        "type": "boulder"
    }
    response = await auth_client.post("/v1/routebase/route", json=data)
    assert response.status_code == 200
    res_data = response.json()
    assert res_data["name"] == "Test Boulder"
    assert res_data["grade"] == "7A+"


@pytest.mark.asyncio
async def test_search_routes_paginated(client: AsyncClient):
    # Setup some routes
    crag = CragDocument(
        name="Search Crag", 
        area="Test Area",
        country_id=PydanticObjectId(),
        country_name="Test Country",
        location={"type": "Point", "coordinates": [0,0]}
    )
    await crag.insert()
    
    for i in range(15):
        route = RouteDocument(name=f"Route {i}", grade="6a", crag_id=crag.id, crag_name=crag.name, type=RouteType.LEAD, search_tokens=["route"])
        await route.insert()
        
    response = await client.get("/v1/routebase/search/route", params={"query": "Route", "page": 1, "size": 10})
    assert response.status_code == 200
    res_data = response.json()
    
    assert isinstance(res_data, list)
    assert len(res_data) == 10
    assert res_data[0]["name"].startswith("Route")

@pytest.mark.asyncio
async def test_search_crags_paginated(client: AsyncClient):
    for i in range(15):
        crag = CragDocument(
            name=f"Crag {i}", 
            area="Test Area",
            country_id=PydanticObjectId(),
            country_name="Test Country",
            location={"type": "Point", "coordinates": [0,0]},
            search_tokens=["crag"]
        )
        await crag.insert()
        
    response = await client.get("/v1/routebase/search/crag", params={"query": "Crag", "page": 1, "size": 10})
    assert response.status_code == 200
    res_data = response.json()
    
    assert isinstance(res_data, list)
    assert len(res_data) == 10
    assert res_data[0]["name"].startswith("Crag")

@pytest.mark.asyncio
async def test_delete_crag_cascades(auth_client: AsyncClient):
    crag = CragDocument(
        name="Delete Crag", 
        area="Test Area",
        country_id=PydanticObjectId(),
        country_name="Test Country",
        location={"type": "Point", "coordinates": [0,0]}
    )
    await crag.insert()
    
    route = RouteDocument(name="Delete Route", grade="6a", crag_id=crag.id, crag_name=crag.name, type=RouteType.LEAD)
    await route.insert()
    
    response = await auth_client.delete(f"/v1/routebase/crag/{crag.id}")
    assert response.status_code == 204
    
    # Check that crag is deleted
    assert await CragDocument.get(crag.id) is None
    
    # Check that route is deleted
    assert await RouteDocument.get(route.id) is None

@pytest.mark.asyncio
async def test_delete_route_cascades(auth_client: AsyncClient, test_user: UserDocument):
    crag = CragDocument(
        name="Delete Crag 2", 
        area="Test Area",
        country_id=PydanticObjectId(),
        country_name="Test Country",
        location={"type": "Point", "coordinates": [0,0]}
    )
    await crag.insert()
    
    route = RouteDocument(name="Delete Route 2", grade="6a", crag_id=crag.id, crag_name=crag.name, type=RouteType.LEAD)
    await route.insert()
    
    beta = BetaDocument(
        name="Beta Name",
        author_name="Test User",
        route_id=route.id,
        author_id=test_user.id,
        title="Beta",
        content="",
        language="pl"
    )
    await beta.insert()
    
    response = await auth_client.delete(f"/v1/routebase/route/{route.id}")
    assert response.status_code == 204
    
    # Check that route is deleted
    assert await RouteDocument.get(route.id) is None
    
    # Check that beta is deleted
    assert await BetaDocument.get(beta.id) is None

@pytest.mark.asyncio
async def test_update_crag_location_history(auth_client: AsyncClient, test_user: UserDocument):
    country = CountryDocument(name="Test Country 3", flag="🇵🇱")
    await country.insert()
    
    # 1. Create Crag with location
    crag_data = {
        "name": "Crag Location History",
        "area": "Test Area",
        "country_id": str(country.id),
        "country_name": country.name,
        "location": {"type": "Point", "coordinates": [10.0, 20.0]},
    }
    response = await auth_client.post("/v1/routebase/crag", json=crag_data)
    assert response.status_code == 200
    crag_id = response.json()["_id"]
    
    # History should have 1 item from creation
    history_count = await CragLocationHistory.find(CragLocationHistory.crag_id == PydanticObjectId(crag_id)).count()
    assert history_count == 1
    
    # 2. Update location
    new_location = {"type": "Point", "coordinates": [11.0, 21.0]}
    response = await auth_client.patch(f"/v1/routebase/crag/{crag_id}/location", json={"location": new_location})
    assert response.status_code == 200
    
    # History should have 2 items now
    history_items = await CragLocationHistory.find(CragLocationHistory.crag_id == PydanticObjectId(crag_id)).sort(-CragLocationHistory.changed_at).to_list()
    assert len(history_items) == 2
    
    # Check that old_location and new_location are correct for the update
    assert history_items[0].old_location.coordinates == [10.0, 20.0]
    assert history_items[0].new_location.coordinates == [11.0, 21.0]
    
    # Check that creation history has old_location = None
    assert history_items[1].old_location is None
    assert history_items[1].new_location.coordinates == [10.0, 20.0]
    
    # 3. Edge Case: Update with identical location should not create new history item
    response = await auth_client.patch(f"/v1/routebase/crag/{crag_id}/location", json={"location": new_location})
    assert response.status_code == 200
    
    # History should STILL have 2 items
    history_count = await CragLocationHistory.find(CragLocationHistory.crag_id == PydanticObjectId(crag_id)).count()
    assert history_count == 2
    
    # 4. Edge Case: Invalid location coordinates format
    invalid_location2 = {"type": "Point", "coordinates": ["abc", "def"]}
    response = await auth_client.patch(f"/v1/routebase/crag/{crag_id}/location", json={"location": invalid_location2})
    assert response.status_code == 422  # Unprocessable Entity
    
    # History should still have 2 items
    history_count = await CragLocationHistory.find(CragLocationHistory.crag_id == PydanticObjectId(crag_id)).count()
    assert history_count == 2

