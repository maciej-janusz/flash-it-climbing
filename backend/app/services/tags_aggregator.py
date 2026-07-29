from beanie import PydanticObjectId
from app.models.routebase import RouteDocument

class TagsAggregator:
    @staticmethod
    async def modify_tag_stats(route_id: PydanticObjectId, tags_to_add: list[str] = None, tags_to_remove: list[str] = None) -> None:
        if not tags_to_add and not tags_to_remove:
            return
            
        inc_query = {}
        
        for t in (tags_to_add or []):
            inc_query[f"tag_stats.{str(t)}"] = inc_query.get(f"tag_stats.{str(t)}", 0) + 1
            
        for t in (tags_to_remove or []):
            inc_query[f"tag_stats.{str(t)}"] = inc_query.get(f"tag_stats.{str(t)}", 0) - 1
            
        if not inc_query:
            return
            
        # Atomic update
        await RouteDocument.find_one({"_id": route_id}).update({"$inc": inc_query})
