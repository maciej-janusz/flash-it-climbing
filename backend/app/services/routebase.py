from typing import List, Optional, Iterable, Callable, Coroutine, Any, Union
from fastapi import HTTPException, status
from app.models.routebase import RouteDocument, CragDocument, CountryDocument
from app.models.users import UserDocument
from app.schemas.routebase import RouteType
from pymongo.errors import DuplicateKeyError
from app.schemas.routebase import RouteCreate, CragCreate, LocationHistoryItem
from app.services.utils import clean_string, validate_id
from app.models.betadocs import BetaDocument
from app.services.betadocs.core import BetaDocsCoreService
import asyncio
import re

class RoutebaseService:
    @staticmethod
    async def fetch_crags_by_country(country_id: str) -> List[CragDocument]:
        """Fetch all crags for a specific country."""
        country_id = validate_id(country_id)

        crags = await CragDocument.find(CragDocument.country_id == country_id).sort(+CragDocument.name).to_list()
        return crags
    
    @staticmethod
    async def fetch_all_crags() -> List[CragDocument]:
        """Fetch all crags."""
        crags = await CragDocument.find_all().sort(+CragDocument.name).to_list()
        return crags

    @staticmethod
    async def fetch_popular_crags(limit: int = 6) -> List[CragDocument]:
        """Fetch popular crags based on betas and routes."""
        crags = await CragDocument.find_all().sort([("beta_cnt", -1), ("routes_cnt", -1)]).limit(limit).to_list()
        return crags
    
    @staticmethod
    async def fetch_all_countries() -> List[CountryDocument]:
        """Fetch all countries sorted by name."""
        countries = await CountryDocument.find_all().sort(+CountryDocument.name).to_list()
        return countries
    
    @staticmethod
    async def fetch_routes_by_crag(crag_id: str) -> List[RouteDocument]:
        """Fetch all routes for a specific crag."""
        crag_id = validate_id(crag_id)
        
        routes = await RouteDocument.find(RouteDocument.crag_id == crag_id).sort(+RouteDocument.name).to_list()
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

        grade = grade.lower()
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
        
        crag.location = location
        if crag.location_history is None:
            crag.location_history = []
        crag.location_history.append(LocationHistoryItem(location=location, user_id=user.id))
        
        try:
            await crag.save()
        except Exception:
            raise HTTPException(status_code=400, detail="Invalid fields")
        return crag
    
    @staticmethod
    async def add_crag(country_id: str, name: str, area: str, description: Optional[str], location: Optional[Any], user: UserDocument) -> CragDocument:
        """Add a new crag to the database."""
        country_id = validate_id(country_id)

        country = await CountryDocument.get(country_id)
        if not country:
            raise HTTPException(status_code=404, detail="Country not found")
        
        search_tokens = RoutebaseService._generate_weighted_tokens([name, area, country.name])
        
        location_history = []
        if location:
            location_history.append(LocationHistoryItem(location=location, user_id=user.id))
            
        crag = CragDocument(
            country_id=country_id, 
            name=name, 
            area=area,  
            country_name=country.name,
            description=description,
            location=location,
            location_history=location_history,
            search_tokens = search_tokens,
            author_id=user.id
        )

        try:
            crag = await crag.insert()
        except DuplicateKeyError:
            raise HTTPException(status_code=400, detail="Crag already exists")
        except Exception:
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
    async def add_routes(payloads: List[RouteCreate], user: UserDocument):
        sem = asyncio.Semaphore(10)

        async def safe_add(p: RouteCreate):
            async with sem:
                return await RoutebaseService.add_route(
                    p.crag_id, p.name, p.grade, p.type, user
                )

        return await RoutebaseService._grouped_insert(safe_add, payloads)


    @staticmethod
    async def add_crags(payloads: List[CragCreate], user: UserDocument):
        sem = asyncio.Semaphore(10)

        async def safe_add(p: CragCreate):
            async with sem:
                return await RoutebaseService.add_crag(
                    p.country_id, p.name, p.area, p.description, p.location, user
                )

        return await RoutebaseService._grouped_insert(safe_add, payloads)


    @staticmethod
    async def _grouped_insert(add_func: Callable[[Union[CragCreate, RouteCreate]], Coroutine[Any, Any, Union[CragDocument, RouteDocument]]], payloads):
        tasks = [add_func(p) for p in payloads]

        results = await asyncio.gather(*tasks, return_exceptions=True)

        final_results = []
        errors = []

        for res in results:
            if isinstance(res, Exception):
                errors.append(str(res))
            else:
                final_results.append(res)

        if not final_results and errors:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail={"message": "All operations failed", "errors": errors}
            )

        return final_results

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
        for route in routes:
            await RoutebaseService.delete_route(str(route.id), user)
            
        await crag.delete()