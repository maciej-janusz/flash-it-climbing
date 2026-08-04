import pytest
from fastapi import HTTPException
from app.services.routebase import RoutebaseService
from app.models.routebase import RouteDocument, CragDocument, CountryDocument
from app.schemas.routebase import RouteCreate, CragCreate, RouteType
from beanie import PydanticObjectId

pytestmark = pytest.mark.asyncio

async def test_fetch_all_countries(db):
    c1 = CountryDocument(name="Poland", flag="PL")
    c2 = CountryDocument(name="Austria", flag="AT")
    await c1.insert()
    await c2.insert()
    
    countries = await RoutebaseService.fetch_all_countries()
    assert len(countries) == 2
    # Check sort order by name (Austria should be first)
    assert countries[0].name == "Austria"
    assert countries[1].name == "Poland"

async def test_fetch_crags_by_country(db):
    country_id = PydanticObjectId()
    crag1 = CragDocument(name="Jura", area="Krakow", country_id=country_id, country_name="Poland")
    crag2 = CragDocument(name="Sokoliki", area="Sudety", country_id=country_id, country_name="Poland")
    await crag1.insert()
    await crag2.insert()
    
    crags = await RoutebaseService.fetch_crags_by_country(str(country_id))
    assert len(crags) == 2
    # Check sorting
    assert crags[0].name == "Jura"
    assert crags[1].name == "Sokoliki"

async def test_fetch_crag_and_route_not_found():
    random_id = str(PydanticObjectId())
    
    with pytest.raises(HTTPException) as exc_info:
        await RoutebaseService.fetch_crag(random_id)
    assert exc_info.value.status_code == 404
    
    with pytest.raises(HTTPException) as exc_info:
        await RoutebaseService.fetch_route(random_id)
    assert exc_info.value.status_code == 404

async def test_add_route_and_crag(db, test_user):
    # 1. Add country and crag first
    country = CountryDocument(name="Spain", flag="ES")
    await country.insert()
    
    crag = await RoutebaseService.add_crag(
        str(country.id), "Margalef", "Catalonia", None, None, test_user
    )
    assert crag.name == "Margalef"
    assert crag.author_id == test_user.id
    
    # 2. Add route to crag
    route = await RoutebaseService.add_route(
        str(crag.id), "Perfecto Mundo", "9b+", RouteType.LEAD, test_user
    )
    assert route.name == "Perfecto Mundo"
    assert route.grade == "9b+"
    assert route.author_id == test_user.id
    
    # Check duplicate crag -> 400
    with pytest.raises(HTTPException) as exc_info:
        await RoutebaseService.add_crag(str(country.id), "Margalef", "Catalonia", None, None, test_user)
    assert exc_info.value.status_code == 400
    
    # Check duplicate route -> 400
    with pytest.raises(HTTPException) as exc_info:
        await RoutebaseService.add_route(str(crag.id), "Perfecto Mundo", "9b+", RouteType.LEAD, test_user)
    assert exc_info.value.status_code == 400

async def test_search_crag_and_route(db, test_user):
    country = CountryDocument(name="Poland", flag="PL")
    await country.insert()
    
    crag1 = await RoutebaseService.add_crag(str(country.id), "Sokoliki Biale", "Karpacz", None, None, test_user)
    crag2 = await RoutebaseService.add_crag(str(country.id), "Jura Polnocna", "Olsztyn", None, None, test_user)
    crag3 = await RoutebaseService.add_crag(str(country.id), "Jura Północna", "Jura", None, None, test_user)
    
    await RoutebaseService.add_route(str(crag1.id), "Super Droga", "6a", RouteType.BOULDER, test_user)
    await RoutebaseService.add_route(str(crag2.id), "Droga Do Nieba", "7b", RouteType.LEAD, test_user)
    
    # Search crag
    crags = await RoutebaseService.search_crag("Sokoliki")
    assert len(crags) == 1
    assert crags[0].name == "Sokoliki Biale"
    
    # Search route
    routes = await RoutebaseService.search_route("Droga")
    assert len(routes) == 2
    
    routes_filtered = await RoutebaseService.search_route("Droga", crag_id=str(crag1.id))
    assert len(routes_filtered) == 1
    assert routes_filtered[0]["name"] == "Super Droga"

async def test_batch_add_routes_and_crags(db, test_user):
    country = CountryDocument(name="France", flag="FR")
    await country.insert()
    
    crag_payloads = [
        CragCreate(name="Ceuse", area="Hautes-Alpes", country_id=country.id),
        CragCreate(name="Fontainebleau", area="Paris", country_id=country.id)
    ]
    crags = await RoutebaseService.add_crags(crag_payloads, test_user)
    assert len(crags) == 2
    assert crags[0].name == "Ceuse"
    assert crags[1].name == "Fontainebleau"
    
    route_payloads = [
        RouteCreate(name="Biographie", grade="9a+", crag_id=crags[0].id, type=RouteType.LEAD),
        RouteCreate(name="La Marie-Rose", grade="6a", crag_id=crags[1].id, type=RouteType.BOULDER)
    ]
    routes = await RoutebaseService.add_routes(route_payloads, test_user)
    assert len(routes) == 2
    assert routes[0].name == "Biographie"
    assert routes[1].name == "La Marie-Rose"
