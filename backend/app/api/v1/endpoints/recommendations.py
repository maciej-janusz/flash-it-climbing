import fastapi
from fastapi import APIRouter, Depends, Query, Request
from typing import List, Optional
from fastapi_cache.decorator import cache

from app.services.recommendations import RecommendationService
from app.schemas.routebase import RouteOut
from app.auth.auth_config import fastapi_users
from app.models.users import UserDocument
from app.schemas.utils import Limit

router = APIRouter(tags=["Recommendations"])

current_active_user_optional = fastapi_users.current_user(active=True, optional=True)

def user_key_builder(
    func,
    namespace: Optional[str] = "",
    request: Optional[Request] = None,
    response: Optional[fastapi.Response] = None,
    *args,
    **kwargs,
):
    user = kwargs.get("user")
    user_id = str(user.id) if user else "anonymous"
    
    cache_key = f"{namespace}:{request.method.lower()}:{request.url.path}:{repr(sorted(request.query_params.items()))}:{user_id}"
    return cache_key

@router.get("", response_model=List[RouteOut])
@cache(expire=3600, key_builder=user_key_builder)
async def get_recommended_routes(
    request: Request,
    limit: Limit = 20,
    user: Optional[UserDocument] = Depends(current_active_user_optional)
):
    """
    Fetch recommended routes for the authenticated user based on their preferences
    and location (if provided).
    """
    return await RecommendationService.get_recommendations(user, limit=limit)
