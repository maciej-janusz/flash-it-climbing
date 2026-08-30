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

# build_bounds_filter has its own sync unit tests in test_routebase_bounds_filter.py
# (this module's pytestmark = asyncio would otherwise wrongly flag sync tests).
# fetch_crags_in_bounds itself uses `$geoWithin`, which mongomock (this suite's mocked
# Mongo) doesn't implement, so it can't be exercised through the mocked test DB — the
# query was verified manually against the real dev MongoDB container (2dsphere index
# on CragDocument.location).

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
    crag_result = await RoutebaseService.add_crags(crag_payloads, test_user)
    assert crag_result.skipped == []
    crags = crag_result.created
    assert [c.name for c in crags] == ["Ceuse", "Fontainebleau"]
    
    route_payloads = [
        RouteCreate(name="Biographie", grade="9a+", crag_id=crags[0].id, type=RouteType.LEAD),
        RouteCreate(name="La Marie-Rose", grade="6a", crag_id=crags[1].id, type=RouteType.BOULDER)
    ]
    result = await RoutebaseService.add_routes(route_payloads, test_user)
    assert result.skipped == []
    assert [r.name for r in result.created] == ["Biographie", "La Marie-Rose"]


async def test_batch_add_routes_reports_each_row(db, test_user):
    """A guidebook paste always contains routes that already exist.

    The rows around them still have to land, and the caller has to be told which ones
    did not — failing the whole request used to lose the entire batch over one name.
    """
    from beanie import PydanticObjectId
    from app.schemas.routebase import BatchSkipReason

    country = CountryDocument(name="Spain", flag="ES")
    await country.insert()
    crag = (await RoutebaseService.add_crags(
        [CragCreate(name="Siurana", area="Tarragona", country_id=country.id)], test_user)).created[0]

    await RoutebaseService.add_routes(
        [RouteCreate(name="La Rambla", grade="9a+", crag_id=crag.id, type=RouteType.LEAD)], test_user)

    result = await RoutebaseService.add_routes([
        RouteCreate(name="Fresh One", grade="7a", crag_id=crag.id, type=RouteType.LEAD),
        RouteCreate(name="La Rambla", grade="9a+", crag_id=crag.id, type=RouteType.LEAD),   # already there
        RouteCreate(name="Fresh Two", grade="7b", crag_id=crag.id, type=RouteType.LEAD),
        RouteCreate(name="Homeless", grade="6a", crag_id=PydanticObjectId(), type=RouteType.LEAD),
    ], test_user)

    assert [r.name for r in result.created] == ["Fresh One", "Fresh Two"]
    assert [(s.index, s.name, s.reason) for s in result.skipped] == [
        (1, "La Rambla", BatchSkipReason.DUPLICATE),
        (3, "Homeless", BatchSkipReason.UNKNOWN_PARENT),
    ]

    # the crag counter must only count what actually landed
    refreshed = await CragDocument.get(crag.id)
    assert refreshed.routes_cnt == 3


async def test_batch_add_routes_handles_an_all_duplicate_paste(db, test_user):
    country = CountryDocument(name="Italy", flag="IT")
    await country.insert()
    crag = (await RoutebaseService.add_crags(
        [CragCreate(name="Arco", area="Trentino", country_id=country.id)], test_user)).created[0]

    payload = [RouteCreate(name="Zanzara", grade="6c", crag_id=crag.id, type=RouteType.LEAD)]
    await RoutebaseService.add_routes(payload, test_user)
    result = await RoutebaseService.add_routes(payload, test_user)

    assert result.created == []
    assert len(result.skipped) == 1


async def test_batch_add_crags_reports_each_entry(db, test_user):
    """Crags follow the same contract as routes."""
    from beanie import PydanticObjectId
    from app.schemas.routebase import BatchSkipReason

    country = CountryDocument(name="Norway", flag="NO")
    await country.insert()

    first = await RoutebaseService.add_crags(
        [CragCreate(name="Flatanger", area="Trondelag", country_id=country.id)], test_user)
    assert len(first.created) == 1

    result = await RoutebaseService.add_crags([
        CragCreate(name="Hanshelleren", area="Trondelag", country_id=country.id),
        CragCreate(name="Flatanger", area="Trondelag", country_id=country.id),   # already there
        CragCreate(name="Nowhere", area="Nowhere", country_id=PydanticObjectId()),
    ], test_user)

    assert [c.name for c in result.created] == ["Hanshelleren"]
    assert [(s.index, s.name, s.reason) for s in result.skipped] == [
        (1, "Flatanger", BatchSkipReason.DUPLICATE),
        (2, "Nowhere", BatchSkipReason.UNKNOWN_PARENT),
    ]


async def test_batch_reports_malformed_entries_instead_of_rejecting_the_paste(db, test_user):
    """One unusable entry must not cost the caller the other 199.

    The endpoints take raw objects and validate each one here for exactly this reason:
    handing the list to FastAPI would answer a single bad grade with a 422 for the whole
    request, and without a position the caller cannot tell which entry to fix.
    """
    from app.schemas.routebase import BatchSkipReason

    country = CountryDocument(name="Austria", flag="AT")
    await country.insert()
    crag = (await RoutebaseService.add_crags(
        [{"name": "Schleierwasserfall", "area": "Tirol", "country_id": str(country.id)}], test_user)).created[0]

    result = await RoutebaseService.add_routes([
        {"name": "Weisse Rose", "grade": "8b", "crag_id": str(crag.id), "type": "lead"},
        {"name": "Bad Grade", "grade": "ZZZ", "crag_id": str(crag.id), "type": "lead"},
        {"grade": "7a", "crag_id": str(crag.id), "type": "lead"},               # no name at all
        {"name": "Bad Crag Id", "grade": "7a", "crag_id": "not-an-id", "type": "lead"},
        {"name": "Fine Too", "grade": "7c", "crag_id": str(crag.id), "type": "lead"},
    ], test_user)

    assert [r.name for r in result.created] == ["Weisse Rose", "Fine Too"]
    assert [(s.index, s.name, s.reason) for s in result.skipped] == [
        (1, "Bad Grade", BatchSkipReason.INVALID),
        (2, "(unnamed)", BatchSkipReason.INVALID),
        (3, "Bad Crag Id", BatchSkipReason.INVALID),
    ]
    # the caller is told which field to fix, not just that something was wrong
    assert result.skipped[0].message.startswith("grade:")
    assert result.skipped[1].message.startswith("name:")
    assert result.skipped[2].message.startswith("crag_id:")

    refreshed = await CragDocument.get(crag.id)
    assert refreshed.routes_cnt == 2


async def test_batch_add_crags_reports_malformed_entries(db, test_user):
    from app.schemas.routebase import BatchSkipReason

    country = CountryDocument(name="Switzerland", flag="CH")
    await country.insert()

    result = await RoutebaseService.add_crags([
        {"name": "Magic Wood", "area": "Graubunden", "country_id": str(country.id)},
        {"name": "X", "area": "Graubunden", "country_id": str(country.id)},     # name too short
        "not an object at all",
    ], test_user)

    assert [c.name for c in result.created] == ["Magic Wood"]
    assert [(s.index, s.name, s.reason) for s in result.skipped] == [
        (1, "X", BatchSkipReason.INVALID),
        (2, "(unnamed)", BatchSkipReason.INVALID),
    ]


async def test_extract_coords_from_url_supports_known_shapes():
    at_sign = RoutebaseService._extract_coords_from_url(
        "https://www.google.com/maps/place/Some+Crag/@50.435,19.544,15z"
    )
    assert (at_sign.coordinates[1], at_sign.coordinates[0]) == (50.435, 19.544)

    # Patterns are tried in order, so @lat,lng wins over a !3d!4d pair later in the
    # same URL.
    data_param = RoutebaseService._extract_coords_from_url(
        "https://www.google.com/maps/place/Some+Crag/@50.4,19.5,15z/data=!4m6!3m5!1s0x0:0x0!8m2!3d50.436!4d19.545"
    )
    assert (data_param.coordinates[1], data_param.coordinates[0]) == (50.4, 19.5)

    query_param = RoutebaseService._extract_coords_from_url(
        "https://consent.google.com/ml?continue=https://maps.google.com/?q=50.1,19.2"
    )
    assert (query_param.coordinates[1], query_param.coordinates[0]) == (50.1, 19.2)

    assert RoutebaseService._extract_coords_from_url("https://www.google.com/maps/place/Some+Crag") is None


async def test_resolve_short_maps_link_rejects_unknown_host():
    with pytest.raises(HTTPException) as exc_info:
        await RoutebaseService.resolve_short_maps_link("https://evil.example.com/xyz")
    assert exc_info.value.status_code == 400


async def test_resolve_short_maps_link_follows_redirect(monkeypatch):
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

    location = await RoutebaseService.resolve_short_maps_link("https://maps.app.goo.gl/u2wcWozkCJqgC5Gg7")
    assert location is not None
    assert (location.coordinates[1], location.coordinates[0]) == (50.435, 19.544)
