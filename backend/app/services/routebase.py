from typing import List, Optional, Iterable, Any
from fastapi import HTTPException
from app.models.routebase import RouteDocument, CragDocument, CountryDocument, CragLocationHistory
from app.models.users import UserDocument
from app.schemas.routebase import RouteType
from pymongo.errors import BulkWriteError, DuplicateKeyError
from pydantic import ValidationError
from app.schemas.routebase import (
    BatchCragResult, BatchRouteResult, BatchSkip, BatchSkipReason,
    RouteCreate, CragCreate, RouteUpdate, CragUpdate, BoundsBox, GeoPoint,
)
from beanie import PydanticObjectId
from app.schemas.utils import MAX_COMPLETE_SET
from app.services.utils import clean_string, validate_id
from app.models.betadocs import BetaDocument
from app.models.topos import TopoDocument
from app.services.betadocs.core import BetaDocsCoreService
from app.services.topos.core import ToposCoreService
import logging
import re
import httpx
from urllib.parse import urlparse, unquote

logger = logging.getLogger(__name__)

# Google Maps short links (e.g. https://maps.app.goo.gl/xyz) carry no coordinates
# themselves -- they only appear in the URL after the server-side redirect -- so
# resolving them has to happen here rather than in the browser. Restricted to
# Google's own short-link hosts so this can't double as an open URL-fetch proxy.
ALLOWED_SHORT_LINK_HOSTS = {"maps.app.goo.gl", "goo.gl"}

_COORD_URL_PATTERNS = [
    re.compile(r'@(-?\d+\.\d+),(-?\d+\.\d+)'),
    re.compile(r'!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)'),
    re.compile(r'[?&](?:q|query|ll)=(-?\d+\.\d+),(-?\d+\.\d+)'),
]

class RoutebaseService:
    @staticmethod
    async def fetch_crags_by_country(country_id: str) -> List[CragDocument]:
        """Fetch every crag in a country.

        Not paginated on purpose: the explore map plots one marker per crag, so a page
        would simply hide the rest. Capped so it still cannot scan without bound.
        """
        country_id = validate_id(country_id)

        crags = await (
            CragDocument.find(CragDocument.country_id == country_id)
            .sort(+CragDocument.name)
            .limit(MAX_COMPLETE_SET)
            .to_list()
        )
        return crags
    
    @staticmethod
    async def fetch_all_crags(page: int = 1, limit: int = 100) -> List[CragDocument]:
        """Fetch all crags with pagination."""
        skip = (page - 1) * limit
        crags = await CragDocument.find_all().sort(+CragDocument.name).skip(skip).limit(limit).to_list()
        return crags

    @staticmethod
    async def fetch_popular_crags(limit: int = 6) -> List[CragDocument]:
        """Fetch popular crags based on betas and routes."""
        crags = await CragDocument.find_all().sort([("beta_cnt", -1), ("routes_cnt", -1)]).limit(limit).to_list()
        return crags

    @staticmethod
    def build_bounds_filter(bounds: BoundsBox) -> dict:
        """Build a `$geoWithin` filter for a map viewport box, for the 2dsphere index
        on `location`. Pulled out as a pure function so the antimeridian-wrap edge case
        can be unit tested without a database — mongomock doesn't implement `$geoWithin`.
        """
        # Leaflet's map.getBounds() doesn't wrap longitude at +/-180 during continuous
        # panning — e.g. 185 or -370 are legitimate values, reflecting a logical
        # position on an infinitely-repeating world. GeoJSON requires [-180, 180], so
        # normalize before anything else touches these values. (Latitude is clamped
        # rather than wrapped: it has no equivalent "repeats forever" meaning.)
        sw_lat = max(-90.0, min(90.0, bounds.sw_lat))
        ne_lat = max(-90.0, min(90.0, bounds.ne_lat))
        sw_lng = ((bounds.sw_lng + 180) % 360) - 180
        ne_lng = ((bounds.ne_lng + 180) % 360) - 180

        if sw_lng > ne_lng:
            # The viewport crosses the antimeridian (e.g. panned across the Pacific).
            # A GeoJSON polygon can't express a wrapped box, so fall back to the full
            # longitude range for this latitude band rather than querying the wrong
            # side of the world.
            sw_lng, ne_lng = -180.0, 180.0

        box = {
            "type": "Polygon",
            "coordinates": [[
                [sw_lng, sw_lat], [ne_lng, sw_lat], [ne_lng, ne_lat], [sw_lng, ne_lat], [sw_lng, sw_lat],
            ]],
        }
        return {"location": {"$geoWithin": {"$geometry": box}}}

    @staticmethod
    async def fetch_crags_in_bounds(bounds: BoundsBox, limit: int) -> List[CragDocument]:
        """Fetch crags within a map viewport, using the 2dsphere index on `location`.

        Replaces "fetch page 1 of everything" for the map view — a page has no
        relationship to what's actually on screen, so it either hides crags past an
        arbitrary cutoff or grows unbounded. A viewport query stays cheap regardless
        of how many crags exist overall.
        """
        query_filter = RoutebaseService.build_bounds_filter(bounds)
        crags = await (
            CragDocument.find(query_filter)
            .sort([("beta_cnt", -1), ("routes_cnt", -1)])
            .limit(limit)
            .to_list()
        )
        return crags
    
    @staticmethod
    async def fetch_all_countries() -> List[CountryDocument]:
        """Fetch all countries sorted by name."""
        countries = await CountryDocument.find_all().sort(+CountryDocument.name).to_list()
        return countries
    
    @staticmethod
    async def fetch_routes_by_crag(crag_id: str) -> List[RouteDocument]:
        """Fetch every route in a crag.

        Not paginated on purpose: the topo viewer and editor use this as an id-to-route
        lookup for the lines drawn on a scheme, so a partial list would render those
        lines without a name or grade. Capped so it still cannot scan without bound.
        """
        crag_id = validate_id(crag_id)

        routes = await (
            RouteDocument.find(RouteDocument.crag_id == crag_id)
            .sort(+RouteDocument.name)
            .limit(MAX_COMPLETE_SET)
            .to_list()
        )
        return routes
    
    @staticmethod
    async def fetch_crag(crag_id: str) -> CragDocument:
        """Fetch a single crag by its ID."""
        crag_id = validate_id(crag_id)
        crag = await CragDocument.get(crag_id)
        if not crag:
            raise HTTPException(status_code=404, detail="Crag not found")
        return crag
    
    @staticmethod
    async def fetch_route(route_id: str) -> RouteDocument:
        """Fetch a single route by its ID."""
        route_id = validate_id(route_id)

        route = await RouteDocument.get(route_id)
        if not route:
            raise HTTPException(status_code=404, detail="Route not found")
        return route
    
    @staticmethod
    async def update_route(route_id: str, payload: RouteUpdate) -> RouteDocument:
        """Update fields of an existing route (superuser only at endpoint level)."""
        route_id = validate_id(route_id)
        route = await RouteDocument.get(route_id)
        if not route:
            raise HTTPException(status_code=404, detail="Route not found")

        update_data = payload.model_dump(exclude_none=True)
        if not update_data:
            return route

        new_type = update_data.get("type", route.type)
        new_grade = update_data.get("grade", route.grade)
        new_name = update_data.get("name", route.name)

        # Normalize grade casing for the resolved type
        new_grade = new_grade.upper() if new_type == RouteType.BOULDER else new_grade.lower()
        update_data["grade"] = new_grade

        if "name" in update_data or "grade" in update_data:
            update_data["search_tokens"] = RoutebaseService._generate_weighted_tokens(
                [new_name, route.crag_name, new_grade]
            )

        for key, value in update_data.items():
            setattr(route, key, value)

        try:
            await route.save()
        except DuplicateKeyError:
            raise HTTPException(status_code=400, detail="A route with these details already exists")

        return route

    @staticmethod
    async def update_crag(crag_id: str, payload: CragUpdate) -> CragDocument:
        """Update fields of an existing crag (superuser only at endpoint level)."""
        crag_id = validate_id(crag_id)
        crag = await CragDocument.get(crag_id)
        if not crag:
            raise HTTPException(status_code=404, detail="Crag not found")

        update_data = payload.model_dump(exclude_none=True)
        if not update_data:
            return crag

        if "name" in update_data or "area" in update_data:
            new_name = update_data.get("name", crag.name)
            new_area = update_data.get("area", crag.area)
            update_data["search_tokens"] = RoutebaseService._generate_weighted_tokens(
                [new_name, new_area, crag.country_name]
            )

        for key, value in update_data.items():
            setattr(crag, key, value)

        try:
            await crag.save()
        except DuplicateKeyError:
            raise HTTPException(status_code=400, detail="A crag with these details already exists")

        if "name" in update_data:
            await RouteDocument.find(RouteDocument.crag_id == crag.id).update(
                {"$set": {"crag_name": update_data["name"]}}
            )

        return crag

    @staticmethod
    async def add_route(crag_id: str, name: str, grade: str, route_type: RouteType, user: UserDocument) -> RouteDocument:
        """Add a new route to the database."""
        crag_id = validate_id(crag_id)
        
        crag = await CragDocument.get(crag_id)
        if not crag:
            raise HTTPException(status_code=404, detail="Crag not found")
        
        try:
            route_type = RouteType(route_type)
        except ValueError:
            raise HTTPException(status_code=400, detail="Invalid type. allowed: lead, boulder")

        grade = grade.upper() if route_type == RouteType.BOULDER else grade.lower()
        search_tokens = RoutebaseService._generate_weighted_tokens([name, crag.name, grade])

        route = RouteDocument(
            name=name,
            grade=grade,
            crag_id=crag_id,
            crag_name=crag.name,
            type=route_type,
            search_tokens=search_tokens,
            author_id=user.id
        )

        try:
            route = await route.insert()
            await crag.update({"$inc": {"routes_cnt": 1}})
        except DuplicateKeyError:
            raise HTTPException(status_code=400, detail="Route already exists")
        except Exception:
            raise HTTPException(status_code=400, detail="Invalid fields")
        return route

    @staticmethod
    async def update_crag_location(crag_id: str, location: Any, user: UserDocument) -> CragDocument:
        """Update the location of an existing crag."""
        crag_id = validate_id(crag_id)
        crag = await CragDocument.get(crag_id)
        if not crag:
            raise HTTPException(status_code=404, detail="Crag not found")
        
        old_location = crag.location
        if old_location == location:
            return crag
            
        crag.location = location
        
        history_item = CragLocationHistory(
            crag_id=crag.id,
            user_id=user.id,
            old_location=old_location,
            new_location=location
        )
        
        try:
            await crag.save()
            await history_item.insert()
        except Exception:
            raise HTTPException(status_code=400, detail="Invalid fields")
        return crag

    @staticmethod
    def _extract_coords_from_url(url: str) -> Optional[GeoPoint]:
        # Google sometimes resolves a short link to a consent.google.com interstitial
        # instead of the maps URL directly, with the real destination -- coordinates
        # included -- percent-encoded inside its `continue=` parameter (e.g. `q%3D50.1..`
        # instead of `q=50.1..`). Decoding first lets the same patterns match either way.
        url = unquote(url)
        for pattern in _COORD_URL_PATTERNS:
            match = pattern.search(url)
            if match:
                lat, lng = float(match.group(1)), float(match.group(2))
                if -90 <= lat <= 90 and -180 <= lng <= 180:
                    return GeoPoint(coordinates=[lng, lat])
        return None

    @staticmethod
    async def resolve_short_maps_link(url: str) -> Optional[GeoPoint]:
        """Follow a Google Maps short link server-side and pull coordinates out of
        the resolved URL. See ALLOWED_SHORT_LINK_HOSTS for why this only accepts
        Google's own short-link hosts.
        """
        host = urlparse(url).hostname or ""
        if host not in ALLOWED_SHORT_LINK_HOSTS:
            raise HTTPException(status_code=400, detail="Unsupported link host")

        try:
            async with httpx.AsyncClient(follow_redirects=True, max_redirects=5, timeout=5.0) as http_client:
                response = await http_client.get(url)
        except httpx.HTTPError:
            return None

        return RoutebaseService._extract_coords_from_url(str(response.url))

    @staticmethod
    async def add_crag(country_id: str, name: str, area: str, description: Optional[str], location: Optional[Any], user: UserDocument) -> CragDocument:
        """Add a new crag to the database."""
        country_id = validate_id(country_id)

        country = await CountryDocument.get(country_id)
        if not country:
            raise HTTPException(status_code=404, detail="Country not found")
        
        search_tokens = RoutebaseService._generate_weighted_tokens([name, area, country.name])
        
        crag = CragDocument(
            country_id=country_id, 
            name=name, 
            area=area,  
            country_name=country.name,
            description=description,
            location=location,
            search_tokens = search_tokens,
            author_id=user.id
        )

        try:
            await crag.insert()
            if location:
                history_item = CragLocationHistory(
                    crag_id=crag.id,
                    user_id=user.id,
                    old_location=None,
                    new_location=location
                )
                await history_item.insert()
        except DuplicateKeyError:
            raise HTTPException(status_code=400, detail="Crag already exists")
        except Exception as e:
            logger.error("Failed to insert crag: %s", e, exc_info=e)
            raise HTTPException(status_code=400, detail="Invalid fields")
        return crag
    
    @staticmethod
    async def search_route(query: str, page: int = 1, limit: int = 10, crag_id: Optional[str] = None) -> List[RouteDocument]:
        """Perform a weighted search for routes."""
        q = clean_string(query).lower().strip()
        words = list(filter(lambda x: len(x) >= 2, q.split()))
        if not words:
            return []

        q_regex = "|".join(re.escape(word) for word in words)

        match_filter = {"search_tokens": {"$all": words}}

        if crag_id is not None:
            crag_id = validate_id(crag_id)
            match_filter["crag_id"] = crag_id

        pipeline = [
            {"$match": match_filter},

            {"$addFields": {
                "search_score": {
                    "$add": [
                        {"$cond": [{"$regexMatch": {"input": "$name", "regex": q_regex, "options": "i"}}, 100, 0]},
                        {"$cond": [{"$regexMatch": {"input": "$crag_name", "regex": q_regex, "options": "i"}}, 50, 0]},
                        {"$cond": [{"$regexMatch": {"input": "$grade", "regex": q_regex, "options": "i"}}, 20, 0]}
                    ]
                }
            }},
            
            {"$sort": {"search_score": -1}},

            {"$skip": (max(1, page) - 1) * limit},
            {"$limit": limit}
        ]

        return await RouteDocument.aggregate(pipeline).to_list()
    
    @staticmethod
    async def search_crag(query: str, page: int = 1, limit: int = 10, country_id: Optional[str] = None) -> List[CragDocument]:
        """Perform a weighted search for crags."""
        q = clean_string(query).lower().strip()
        words = list(filter(lambda x: len(x) >= 2, q.split()))
        if not words:
            return []

        q_regex = "|".join(re.escape(word) for word in words)

        match_filter = {"search_tokens": {"$all": words}}

        if country_id is not None:
            country_id = validate_id(country_id)
            match_filter["country_id"] = country_id

        pipeline = [
            {"$match": match_filter},

            {"$addFields": {
                "search_score": {
                    "$add": [
                        {"$cond": [{"$regexMatch": {"input": "$name", "regex": q_regex, "options": "i"}}, 100, 0]},
                        {"$cond": [{"$regexMatch": {"input": "$area", "regex": q_regex, "options": "i"}}, 50, 0]},
                        {"$cond": [{"$regexMatch": {"input": "$country_name", "regex": q_regex, "options": "i"}}, 20, 0]}
                    ]
                }
            }},
            
            {"$sort": {"search_score": -1}},

            {"$skip": (max(1, page) - 1) * limit},
            {"$limit": limit}
        ]

        return await CragDocument.aggregate(
            pipeline,
            projection_model=CragDocument
        ).to_list()


    @staticmethod
    def _invalid_entry(index: int, raw: object, error: ValidationError) -> BatchSkip:
        """Turn a rejected entry into a skip the caller can act on.

        The batch endpoints take raw dicts rather than parsed models on purpose: letting
        FastAPI validate the list would turn one bad row in a two-hundred-row paste into
        a 422 for the whole request, with no way to tell which row it was.
        """
        name = raw.get("name") if isinstance(raw, dict) else None
        first = error.errors()[0]
        field = ".".join(str(part) for part in first["loc"]) or "entry"
        return BatchSkip(
            index=index,
            name=str(name) if isinstance(name, str) and name else "(unnamed)",
            reason=BatchSkipReason.INVALID,
            message=f"{field}: {first['msg']}",
        )

    @staticmethod
    async def add_routes(payloads: List[dict], user: UserDocument) -> BatchRouteResult:
        """Insert many routes, reporting the outcome of each row.

        Rows are independent: a name that already exists, or one pointing at a crag that
        does not, is reported back rather than failing the whole request. That matters
        because the batch endpoint exists for pasting a page of a guidebook, where some
        of the routes are always already in the database.
        """
        if not payloads:
            return BatchRouteResult()

        from beanie.operators import In

        skipped: List[BatchSkip] = []
        entries: List[tuple[int, RouteCreate]] = []

        for index, raw in enumerate(payloads):
            try:
                entries.append((index, RouteCreate.model_validate(raw)))
            except ValidationError as e:
                skipped.append(RoutebaseService._invalid_entry(index, raw, e))

        crag_ids = list({validate_id(p.crag_id) for _, p in entries})
        crags = await CragDocument.find(In(CragDocument.id, crag_ids)).to_list()
        crags_map = {str(c.id): c for c in crags}

        prepared: List[tuple[int, RouteDocument]] = []

        for index, p in entries:
            crag = crags_map.get(str(validate_id(p.crag_id)))
            if crag is None:
                skipped.append(BatchSkip(index=index, name=p.name, reason=BatchSkipReason.UNKNOWN_PARENT))
                continue

            route_type = RouteType(p.type)
            grade = p.grade.upper() if route_type == RouteType.BOULDER else p.grade.lower()
            prepared.append((index, RouteDocument(
                id=PydanticObjectId(),
                name=p.name,
                grade=grade,
                crag_id=crag.id,
                crag_name=crag.name,
                type=route_type,
                search_tokens=RoutebaseService._generate_weighted_tokens([p.name, crag.name, grade]),
                author_id=user.id,
            )))

        if not prepared:
            return BatchRouteResult(skipped=skipped)

        documents = [doc for _, doc in prepared]
        failed_positions: dict[int, BatchSkipReason] = {}

        try:
            await RouteDocument.insert_many(documents, ordered=False)
        except BulkWriteError as e:
            for error in e.details.get("writeErrors", []):
                failed_positions[error["index"]] = (
                    BatchSkipReason.DUPLICATE if error.get("code") == 11000 else BatchSkipReason.INVALID
                )
        except Exception as e:
            logger.error("Batch route insert failed: %s", e, exc_info=e)
            raise HTTPException(status_code=400, detail="Invalid fields")

        created: List[RouteDocument] = []
        per_crag: dict[str, int] = {}
        for position, (index, doc) in enumerate(prepared):
            reason = failed_positions.get(position)
            if reason is not None:
                skipped.append(BatchSkip(index=index, name=doc.name, reason=reason))
                continue
            created.append(doc)
            per_crag[str(doc.crag_id)] = per_crag.get(str(doc.crag_id), 0) + 1

        for crag_id, count in per_crag.items():
            await CragDocument.find({"_id": validate_id(crag_id)}).update({"$inc": {"routes_cnt": count}})

        skipped.sort(key=lambda s: s.index)
        return BatchRouteResult(created=created, skipped=skipped)

    @staticmethod
    async def add_crags(payloads: List[dict], user: UserDocument) -> BatchCragResult:
        """Insert many crags, reporting the outcome of each entry.

        Same contract as add_routes: entries are independent, so a name that already
        exists or a country that does not is reported back instead of failing the
        whole request.
        """
        if not payloads:
            return BatchCragResult()

        from beanie.operators import In

        skipped: List[BatchSkip] = []
        entries: List[tuple[int, CragCreate]] = []
        for index, raw in enumerate(payloads):
            try:
                entries.append((index, CragCreate.model_validate(raw)))
            except ValidationError as e:
                skipped.append(RoutebaseService._invalid_entry(index, raw, e))

        country_ids = list({validate_id(p.country_id) for _, p in entries})
        countries = await CountryDocument.find(In(CountryDocument.id, country_ids)).to_list()
        countries_map = {str(c.id): c for c in countries}

        prepared: List[tuple[int, CragDocument]] = []

        for index, p in entries:
            country = countries_map.get(str(validate_id(p.country_id)))
            if country is None:
                skipped.append(BatchSkip(index=index, name=p.name, reason=BatchSkipReason.UNKNOWN_PARENT))
                continue

            prepared.append((index, CragDocument(
                id=PydanticObjectId(),
                country_id=country.id,
                name=p.name,
                area=p.area,
                country_name=country.name,
                description=p.description,
                location=p.location,
                search_tokens=RoutebaseService._generate_weighted_tokens([p.name, p.area, country.name]),
                author_id=user.id,
            )))

        if not prepared:
            return BatchCragResult(skipped=skipped)

        documents = [doc for _, doc in prepared]
        failed_positions: dict[int, BatchSkipReason] = {}

        try:
            await CragDocument.insert_many(documents, ordered=False)
        except BulkWriteError as e:
            for error in e.details.get("writeErrors", []):
                failed_positions[error["index"]] = (
                    BatchSkipReason.DUPLICATE if error.get("code") == 11000 else BatchSkipReason.INVALID
                )
        except Exception as e:
            logger.error("Batch crag insert failed: %s", e, exc_info=e)
            raise HTTPException(status_code=400, detail="Invalid fields")

        created: List[CragDocument] = []
        for position, (index, doc) in enumerate(prepared):
            reason = failed_positions.get(position)
            if reason is not None:
                skipped.append(BatchSkip(index=index, name=doc.name, reason=reason))
                continue
            created.append(doc)

        history = [
            CragLocationHistory(crag_id=c.id, user_id=user.id, old_location=None, new_location=c.location)
            for c in created if c.location
        ]
        if history:
            await CragLocationHistory.insert_many(history)

        skipped.sort(key=lambda s: s.index)
        return BatchCragResult(created=created, skipped=skipped)

    @staticmethod
    def _generate_weighted_tokens(items: Iterable[str]) -> List[str]:
        tokens = set()
        
        for item in items:
            for word in clean_string(item).lower().split():
                for i in range(2, len(word) + 1):
                    tokens.add(word[:i])
        
        return list(tokens)

    @staticmethod
    async def delete_route(route_id: str, user: UserDocument) -> None:
        route_id = validate_id(route_id)
        route = await RouteDocument.get(route_id)
        if not route:
            raise HTTPException(status_code=404, detail="Route not found")
        
        crag = await CragDocument.get(route.crag_id)
        if crag:
            await crag.update({"$inc": {"routes_cnt": -1}})
            
        betas = await BetaDocument.find(BetaDocument.route_id == route.id).to_list()
        for b in betas:
            await BetaDocsCoreService.delete_beta(str(b.id), user)
            
        await route.delete()

    @staticmethod
    async def delete_crag(crag_id: str, user: UserDocument) -> None:
        crag_id = validate_id(crag_id)
        crag = await CragDocument.get(crag_id)
        if not crag:
            raise HTTPException(status_code=404, detail="Crag not found")
            
        routes = await RouteDocument.find(RouteDocument.crag_id == crag.id).to_list()
        route_ids = [r.id for r in routes]

        if route_ids:
            betas = await BetaDocument.find({"route_id": {"$in": route_ids}}).to_list()
            for b in betas:
                await BetaDocsCoreService.delete_beta(str(b.id), user)

            await RouteDocument.find({"crag_id": crag.id}).delete()

        # Topos hang off the crag rather than off a route, so deleting the routes above
        # leaves them behind — as orphaned documents and as unreferenced media in S3.
        topos = await TopoDocument.find(TopoDocument.crag_id == crag.id).to_list()
        for t in topos:
            await ToposCoreService.delete_topo(str(t.id), user)

        await crag.delete()