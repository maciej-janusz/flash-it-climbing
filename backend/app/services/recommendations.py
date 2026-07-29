import logging
from typing import List, Optional
from beanie import PydanticObjectId
from app.models.users import UserDocument
from app.models.routebase import RouteDocument
from app.schemas.routebase import RouteType

logger = logging.getLogger(__name__)

LEAD_GRADES = ["4a", "4a+", "4b", "4b+", "4c", "4c+", "5a", "5a+", "5b", "5b+", "5c", "5c+", 
               "6a", "6a+", "6b", "6b+", "6c", "6c+", "7a", "7a+", "7b", "7b+", "7c", "7c+", 
               "8a", "8a+", "8b", "8b+", "8c", "8c+", "9a", "9a+", "9b", "9b+", "9c", "9c+"]

BOULDER_GRADES = [g.upper() for g in LEAD_GRADES]

def get_grades_in_range(os_grade: Optional[str], rp_grade: Optional[str], is_boulder: bool) -> tuple[List[str], List[str]]:
    grade_list = BOULDER_GRADES if is_boulder else LEAD_GRADES
    
    if not os_grade and not rp_grade:
        return [], []
        
    try:
        os_idx = grade_list.index(os_grade) if os_grade and os_grade in grade_list else 0
        rp_idx = grade_list.index(rp_grade) if rp_grade and rp_grade in grade_list else len(grade_list) - 1
        
        start = min(os_idx, rp_idx)
        # accept 1 grade harder routes
        end = min(max(os_idx, rp_idx) + 1, len(grade_list) - 1)
        return grade_list[0:end+1], grade_list[start:end+1]
    except ValueError:
        return [], []

class RecommendationService:
    @staticmethod
    async def get_popular_routes(limit: int = 8) -> List[RouteDocument]:
        return await RouteDocument.find({}).sort("-beta_cnt").limit(limit).to_list()

    @staticmethod
    async def get_recommendations(user: Optional[UserDocument], limit: int = 8) -> List[RouteDocument]:
        if not user:
            return await RecommendationService.get_popular_routes(limit)
            
        preferred_tags = [str(tag) for tag in user.route_preferences]
        
        has_tags = len(preferred_tags) > 0
        has_sport = user.sport_level and (user.sport_level.os or user.sport_level.rp)
        has_boulder = user.boulder_level and (user.boulder_level.flash or user.boulder_level.rp)
        
        if not has_tags and not has_sport and not has_boulder:
            return await RecommendationService.get_popular_routes(limit)
            
        lead_all_grades, lead_sweet_grades = get_grades_in_range(
            user.sport_level.os if user.sport_level else None,
            user.sport_level.rp if user.sport_level else None,
            False
        )
        boulder_all_grades, boulder_sweet_grades = get_grades_in_range(
            user.boulder_level.flash if user.boulder_level else None,
            user.boulder_level.rp if user.boulder_level else None,
            True
        )
        
        grade_match_conditions = []
        if lead_all_grades:
            grade_match_conditions.append({
                "type": RouteType.LEAD.value,
                "grade": {"$in": lead_all_grades}
            })
        if boulder_all_grades:
            grade_match_conditions.append({
                "type": RouteType.BOULDER.value,
                "grade": {"$in": boulder_all_grades}
            })
            
        match_stage = {}
        if grade_match_conditions:
            match_stage["$or"] = grade_match_conditions
                
        pipeline = []
        
        if match_stage:
            pipeline.append({"$match": match_stage})
            
        pipeline.append({
            "$addFields": {
                "base_score": {
                    "$sum": {
                        "$map": {
                            "input": {
                                "$filter": {
                                    "input": {"$objectToArray": {"$ifNull": ["$tag_stats", {}]}},
                                    "as": "stat",
                                    "cond": {"$in": ["$$stat.k", preferred_tags]}
                                }
                            },
                            "as": "matched",
                            "in": "$$matched.v"
                        }
                    }
                },
                "grade_bonus": {
                    "$cond": {
                        "if": {
                            "$or": [
                                {"$and": [{"$eq": ["$type", RouteType.LEAD.value]}, {"$in": ["$grade", lead_sweet_grades]}]},
                                {"$and": [{"$eq": ["$type", RouteType.BOULDER.value]}, {"$in": ["$grade", boulder_sweet_grades]}]}
                            ]
                        },
                        "then": 100,
                        "else": 0
                    }
                }
            }
        })
        
        pipeline.append({
            "$addFields": {
                "tag_bonus": {
                    "$cond": {
                        "if": {"$gt": ["$base_score", 0]},
                        "then": 1000,
                        "else": 0
                    }
                }
            }
        })
        
        pipeline.append({
            "$addFields": {
                "match_score": {"$add": ["$tag_bonus", "$base_score", "$grade_bonus"]}
            }
        })
        
        pipeline.append({
            "$sort": {
                "match_score": -1,
                "beta_cnt": -1
            }
        })
        
        pipeline.append({"$limit": limit})
        
        try:
            results = await RouteDocument.aggregate(pipeline).to_list()
            if not results:
                return await RouteDocument.find({}).sort("-beta_cnt").limit(limit).to_list()
            return [RouteDocument(**r) for r in results]
        except Exception as e:
            logger.error(f"Error in recommendation pipeline: {e}")
            return []
