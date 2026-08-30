from fastapi import APIRouter, Depends, Query, Response, status
from typing import List, Optional

from app.services.routebase import RoutebaseService
from app.schemas.routebase import (
    BatchCragResult, BatchEntries, BatchRouteResult,
    RouteCreate, RouteOut, CragCreate, CragOut, CountryOut, CragUpdateLocation, RouteUpdate, CragUpdate,
    BoundsBox, ResolvedLocation,
)
from app.auth.auth_config import fastapi_users
from app.schemas.utils import Limit, Page, SearchQuery

router = APIRouter(tags=["Route"])

#get
@router.get("/routes/{crag_id}", response_model=List[RouteOut])
async def get_routes(crag_id: str):
    """Fetch all routes for a given crag ID."""
    return await RoutebaseService.fetch_routes_by_crag(crag_id)

@router.get("/route/{route_id}", response_model=RouteOut)
async def get_route_by_id(route_id: str):
    """Fetch a single route by its ID."""
    return await RoutebaseService.fetch_route(route_id)

@router.get("/crags/popular", response_model=List[CragOut])
async def get_popular_crags(limit: Limit = 6):
    """Fetch popular crags limited by amount."""
    return await RoutebaseService.fetch_popular_crags(limit)

@router.get("/crags/in-bounds", response_model=List[CragOut])
async def get_crags_in_bounds(
    sw_lat: float = Query(...),
    sw_lng: float = Query(...),
    ne_lat: float = Query(...),
    ne_lng: float = Query(...),
    limit: int = Query(300, ge=1, le=500),
):
    """Fetch crags within a map viewport (southwest/northeast corners).

    Coordinates aren't range-checked here: Leaflet's map.getBounds() doesn't wrap
    longitude at +/-180 during continuous panning (e.g. 185, -370 are legitimate,
    reflecting a logical position on an infinitely-repeating world), so the service
    normalizes rather than the endpoint rejecting.
    """
    bounds = BoundsBox(sw_lat=sw_lat, sw_lng=sw_lng, ne_lat=ne_lat, ne_lng=ne_lng)
    return await RoutebaseService.fetch_crags_in_bounds(bounds, limit)

@router.get("/crags/{country_id}", response_model=List[CragOut])
async def get_crags_by_country(country_id: str):
    """Fetch all crags for a given country ID."""
    return await RoutebaseService.fetch_crags_by_country(country_id)

@router.get("/crags", response_model=List[CragOut])
async def get_all_crags(page: Page = 1, limit: Limit = 100):
    """Fetch all crags with pagination."""
    return await RoutebaseService.fetch_all_crags(page=page, limit=limit)

@router.get("/crag/{crag_id}", response_model=CragOut)
async def get_crag_by_id(crag_id: str):
    """Fetch a single crag by its ID."""
    return await RoutebaseService.fetch_crag(crag_id)

@router.get("/resolve-location", response_model=ResolvedLocation)
async def resolve_location(url: str = Query(..., max_length=2048)):
    """Resolve a Google Maps short link (maps.app.goo.gl) to coordinates by
    following the redirect server-side -- the short link carries no coordinates
    itself, so a client-side regex can never parse it."""
    location = await RoutebaseService.resolve_short_maps_link(url)
    return ResolvedLocation(location=location)

@router.get("/countries", response_model=List[CountryOut])
async def get_countries() :
    """Fetch all available countries."""
    return await RoutebaseService.fetch_all_countries()

@router.get("/search/route", response_model=List[RouteOut])
async def search_route(query: SearchQuery, page: Page = 1, crag_id: Optional[str] = None):
    """Search for routes by query string, optionally filtered by crag."""
    return await RoutebaseService.search_route(query, page=page, crag_id=crag_id)

@router.get("/search/crag", response_model=List[CragOut])
async def search_crag(query: SearchQuery, page: Page = 1, country_id: Optional[str] = None):
    """Search for crags by query string, optionally filtered by country."""
    return await RoutebaseService.search_crag(query, page=page, country_id=country_id)

current_active_user = fastapi_users.current_user(active=True)
current_active_verified_user = fastapi_users.current_user(active=True, verified=True)
current_superuser = fastapi_users.current_user(active=True, verified=True, superuser=True)

@router.post("/route", response_model=RouteOut)
async def add_route(payload: RouteCreate, user=Depends(current_active_verified_user)):
    """Add a new route to a crag. Requires authentication."""
    return await RoutebaseService.add_route(payload.crag_id, payload.name, payload.grade, payload.type, user)

@router.patch("/route/{route_id}", response_model=RouteOut)
async def update_route(route_id: str, payload: RouteUpdate, user=Depends(current_superuser)):
    """Update a route. Requires superuser."""
    return await RoutebaseService.update_route(route_id, payload)

@router.patch("/crag/{crag_id}", response_model=CragOut)
async def update_crag(crag_id: str, payload: CragUpdate, user=Depends(current_superuser)):
    """Update a crag. Requires superuser."""
    return await RoutebaseService.update_crag(crag_id, payload)

@router.patch("/crag/{crag_id}/location", response_model=CragOut)
async def update_crag_location(crag_id: str, payload: CragUpdateLocation, user=Depends(current_active_verified_user)):
    """Update the location of a crag. Requires authentication."""
    return await RoutebaseService.update_crag_location(crag_id, payload.location, user)

@router.post("/crag", response_model=CragOut)
async def add_crag(payload: CragCreate, user=Depends(current_active_verified_user)):
    """Add a new crag. Requires authentication."""
    return await RoutebaseService.add_crag(payload.country_id, payload.name, payload.area, payload.description, payload.location, user)

@router.post("/routes", response_model=BatchRouteResult)
async def add_routes(payloads: BatchEntries, user=Depends(current_superuser)):
    """Batch add routes, each entry shaped like RouteCreate.

    Rows are reported individually — see BatchRouteResult. Requires superuser.
    """
    return await RoutebaseService.add_routes(payloads, user)

@router.post("/crags", response_model=BatchCragResult)
async def add_crags(payloads: BatchEntries, user=Depends(current_superuser)):
    """Batch add crags, each entry shaped like CragCreate.

    Entries are reported individually — see BatchCragResult. Requires superuser.
    """
    return await RoutebaseService.add_crags(payloads, user)

@router.delete("/route/{route_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_route(route_id: str, user=Depends(current_superuser)):
    """Delete a route. Requires superuser."""
    await RoutebaseService.delete_route(route_id, user)
    return Response(status_code=status.HTTP_204_NO_CONTENT)

@router.delete("/crag/{crag_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_crag(crag_id: str, user=Depends(current_superuser)):
    """Delete a crag. Requires superuser."""
    await RoutebaseService.delete_crag(crag_id, user)
    return Response(status_code=status.HTTP_204_NO_CONTENT)