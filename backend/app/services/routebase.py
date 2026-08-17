from typing import List, Optional, Iterable, Callable, Coroutine, Any, Union
from fastapi import HTTPException, status
from app.models.routebase import RouteDocument, CragDocument, CountryDocument, CragLocationHistory
from app.models.users import UserDocument
from app.schemas.routebase import RouteType
from pymongo.errors import DuplicateKeyError
from app.schemas.routebase import RouteCreate, CragCreate, RouteUpdate, CragUpdate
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
            print("CRAG INSERT ERROR", repr(e))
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
        if not payloads:
            return []
            
        from beanie.operators import In
        from beanie.operators import In
        crag_ids = list({validate_id(p.crag_id) for p in payloads})
        crags = await CragDocument.find(In(CragDocument.id, crag_ids)).to_list()
        crags_map = {str(c.id): c for c in crags}

        route_docs = []
        crag_increments = {}

        for p in payloads:
            crag_id_str = str(validate_id(p.crag_id))
            if crag_id_str not in crags_map:
                continue
                
            crag = crags_map[crag_id_str]
            
            try:
                route_type = RouteType(p.type)
            except ValueError:
                continue
                
            grade = p.grade.upper() if route_type == RouteType.BOULDER else p.grade.lower()
            search_tokens = RoutebaseService._generate_weighted_tokens([p.name, crag.name, grade])

            route = RouteDocument(
                name=p.name,
                grade=grade,
                crag_id=crag.id,
                crag_name=crag.name,
                type=route_type,
                search_tokens=search_tokens,
                author_id=user.id
            )
            route_docs.append(route)
            crag_increments[crag_id_str] = crag_increments.get(crag_id_str, 0) + 1

        if not route_docs:
            raise HTTPException(status_code=400, detail="No valid routes to add")
            
        try:
            res = await RouteDocument.insert_many(route_docs)
            for route, inserted_id in zip(route_docs, res.inserted_ids):
                route.id = validate_id(str(inserted_id))
            for cid, count in crag_increments.items():
                await CragDocument.find({"_id": validate_id(cid)}).update({"$inc": {"routes_cnt": count}})
        except DuplicateKeyError:
            raise HTTPException(status_code=400, detail="One or more routes already exist")
        except Exception:
            raise HTTPException(status_code=400, detail="Invalid fields")
            
        return route_docs

    @staticmethod
    async def add_crags(payloads: List[CragCreate], user: UserDocument):
        if not payloads:
            return []
            
        from beanie.operators import In
        country_ids = list({validate_id(p.country_id) for p in payloads})
        countries = await CountryDocument.find(In(CountryDocument.id, country_ids)).to_list()
        countries_map = {str(c.id): c for c in countries}
        
        crag_docs = []
        for p in payloads:
            country_id_str = str(validate_id(p.country_id))
            if country_id_str not in countries_map:
                continue
            country = countries_map[country_id_str]
            
            search_tokens = RoutebaseService._generate_weighted_tokens([p.name, p.area, country.name])
            crag = CragDocument(
                country_id=country.id,
                name=p.name,
                area=p.area,
                country_name=country.name,
                description=p.description,
                location=p.location,
                search_tokens=search_tokens,
                author_id=user.id
            )
            crag_docs.append(crag)

        if not crag_docs:
            raise HTTPException(status_code=400, detail="No valid crags to add")

        try:
            res = await CragDocument.insert_many(crag_docs)
            for crag, inserted_id in zip(crag_docs, res.inserted_ids):
                crag.id = validate_id(str(inserted_id))
            history_docs = []
            for crag in crag_docs:
                if crag.location:
                    history_docs.append(
                        CragLocationHistory(
                            crag_id=crag.id,
                            user_id=user.id,
                            old_location=None,
                            new_location=crag.location
                        )
                    )
            if history_docs:
                await CragLocationHistory.insert_many(history_docs)
        except DuplicateKeyError:
            raise HTTPException(status_code=400, detail="One or more crags already exist")
        except Exception:
            raise HTTPException(status_code=400, detail="Invalid fields")
            
        return crag_docs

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
            
        await crag.delete()