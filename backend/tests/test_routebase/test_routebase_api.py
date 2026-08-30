import pytest
from httpx import AsyncClient
from app.models.routebase import RouteDocument, CragDocument, CountryDocument

pytestmark = pytest.mark.asyncio

async def test_api_countries_and_crags(client, test_user):
    # 1. Add country and crag to DB
    country = CountryDocument(name="Italy", flag="IT")
    await country.insert()
    
    crag = CragDocument(
        name="Arco",
        area="Trentino",
        country_id=country.id,
        country_name="Italy",
        author_id=test_user.id
    )
    await crag.insert()
    
    # Test GET countries
    response = await client.get("/v1/routebase/countries")
    assert response.status_code == 200
    assert len(response.json()) == 1
    assert response.json()[0]["name"] == "Italy"
    
    # Test GET crags
    response = await client.get(f"/v1/routebase/crags/{country.id}")
    assert response.status_code == 200
    assert len(response.json()) == 1
    assert response.json()[0]["name"] == "Arco"
    
    # Test GET crag by ID
    response = await client.get(f"/v1/routebase/crag/{crag.id}")
    assert response.status_code == 200
    assert response.json()["name"] == "Arco"

async def test_api_route_endpoints(client, test_user):
    country = CountryDocument(name="Italy", flag="IT")
    await country.insert()
    
    crag = CragDocument(
        name="Arco",
        area="Trentino",
        country_id=country.id,
        country_name="Italy",
        author_id=test_user.id
    )
    await crag.insert()
    
    route = RouteDocument(
        name="Hotel Supramonte",
        grade="8b",
        crag_id=crag.id,
        crag_name="Arco",
        type="lead",
        author_id=test_user.id
    )
    await route.insert()
    
    # Test GET routes
    response = await client.get(f"/v1/routebase/routes/{crag.id}")
    assert response.status_code == 200
    assert len(response.json()) == 1
    assert response.json()[0]["name"] == "Hotel Supramonte"
    
    # Test GET route by ID
    response = await client.get(f"/v1/routebase/route/{route.id}")
    assert response.status_code == 200
    assert response.json()["name"] == "Hotel Supramonte"

@pytest.mark.asyncio
async def test_api_post_route_and_crag(auth_client: AsyncClient, test_user):
    country = CountryDocument(name="Greece", flag="GR")
    await country.insert()
    
    # 1. Post Crag
    crag_payload = {
        "name": "Kalymnos",
        "area": "Aegean",
        "country_id": str(country.id)
    }
    response = await auth_client.post("/v1/routebase/crag", json=crag_payload)
    assert response.status_code == 200
    crag_data = response.json()
    assert crag_data["name"] == "Kalymnos"
    crag_id = crag_data["_id"]
    
    # 2. Post Route
    route_payload = {
        "name": "Fun de Chich",
        "grade": "8a",
        "crag_id": crag_id,
        "type": "lead"
    }
    response = await auth_client.post("/v1/routebase/route", json=route_payload)
    assert response.status_code == 200
    assert response.json()["name"] == "Fun de Chich"

@pytest.mark.asyncio
async def test_api_batch_post(auth_client: AsyncClient, test_user):
    test_user.is_superuser = True
    await test_user.save()
    
    country = CountryDocument(name="Greece", flag="GR")
    await country.insert()
    
    crags_payload = [
        {"name": "Grande Grotta", "area": "Kalymnos", "country_id": str(country.id)},
        {"name": "Spartacus", "area": "Kalymnos", "country_id": str(country.id)}
    ]
    response = await auth_client.post("/v1/routebase/crags", json=crags_payload)
    assert response.status_code == 200
    res_crags = response.json()["created"]
    assert len(res_crags) == 2
    
    routes_payload = [
        {"name": "Spartacus Route 1", "grade": "6c", "crag_id": res_crags[1]["_id"], "type": "lead"},
        {"name": "Spartacus Route 2", "grade": "7a", "crag_id": res_crags[1]["_id"], "type": "lead"}
    ]
    response = await auth_client.post("/v1/routebase/routes", json=routes_payload)
    assert response.status_code == 200
    assert len(response.json()["created"]) == 2


@pytest.mark.asyncio
async def test_api_batch_post_answers_200_with_a_bad_entry(auth_client: AsyncClient, test_user):
    """A malformed entry comes back as a skip, not as a 422 for the whole paste."""
    test_user.is_superuser = True
    await test_user.save()

    country = CountryDocument(name="Turkey", flag="TR")
    await country.insert()
    response = await auth_client.post("/v1/routebase/crags", json=[
        {"name": "Geyikbayiri", "area": "Antalya", "country_id": str(country.id)},
    ])
    crag_id = response.json()["created"][0]["_id"]

    response = await auth_client.post("/v1/routebase/routes", json=[
        {"name": "Sarkit", "grade": "6b", "crag_id": crag_id, "type": "lead"},
        {"name": "Nonsense", "grade": "ZZZ", "crag_id": crag_id, "type": "lead"},
    ])
    assert response.status_code == 200
    body = response.json()
    assert [r["name"] for r in body["created"]] == ["Sarkit"]
    assert body["skipped"] == [
        {"index": 1, "name": "Nonsense", "reason": "invalid",
         "message": "grade: String should match pattern '^[4-9][a-cA-C]\\+?$'"},
    ]


@pytest.mark.asyncio
async def test_api_batch_post_is_bounded(auth_client: AsyncClient, test_user):
    """A batch is a pasted page, not an import channel."""
    from beanie import PydanticObjectId
    from app.schemas.routebase import MAX_BATCH_SIZE

    test_user.is_superuser = True
    await test_user.save()

    oversized = [{"name": f"Crag {i}", "area": "Area", "country_id": str(PydanticObjectId())}
                 for i in range(MAX_BATCH_SIZE + 1)]
    response = await auth_client.post("/v1/routebase/crags", json=oversized)
    assert response.status_code == 422

async def test_api_searches(client, test_user):
    country = CountryDocument(name="Italy", flag="IT")
    await country.insert()
    
    crag = CragDocument(
        name="Arco Falesia",
        area="Trentino",
        country_id=country.id,
        country_name="Italy",
        search_tokens=["ar", "arc", "arco", "fa", "fal", "fale", "fales", "falesi", "falesia"],
        author_id=test_user.id
    )
    await crag.insert()
    
    route = RouteDocument(
        name="Bella Vista",
        grade="8c",
        crag_id=crag.id,
        crag_name="Arco Falesia",
        type="lead",
        search_tokens=["be", "bel", "bell", "bella", "vi", "vis", "vist", "vista"],
        author_id=test_user.id
    )
    await route.insert()
    
    # Test search crag
    response = await client.get("/v1/routebase/search/crag?query=Arco")
    assert response.status_code == 200
    assert len(response.json()) == 1
    assert response.json()[0]["name"] == "Arco Falesia"
    
    # Test search route
    response = await client.get("/v1/routebase/search/route?query=Bella")
    assert response.status_code == 200
    assert len(response.json()) == 1
    assert response.json()[0]["name"] == "Bella Vista"

async def test_resolve_location_rejects_unsupported_host(client):
    response = await client.get("/v1/routebase/resolve-location?url=https://evil.example.com/xyz")
    assert response.status_code == 400

async def test_resolve_location_follows_short_link(client, monkeypatch):
    import httpx

    class FakeResponse:
        url = "https://www.google.com/maps/place/Some+Crag/@50.435,19.544,15z"

    class FakeAsyncClient:
        def __init__(self, *args, **kwargs):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, *args):
            return False

        async def get(self, url):
            return FakeResponse()

    monkeypatch.setattr(httpx, "AsyncClient", FakeAsyncClient)

    response = await client.get("/v1/routebase/resolve-location?url=https://maps.app.goo.gl/u2wcWozkCJqgC5Gg7")
    assert response.status_code == 200
    body = response.json()
    assert body["location"]["coordinates"] == [19.544, 50.435]
