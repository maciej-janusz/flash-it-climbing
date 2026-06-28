from fastapi import APIRouter
from app.models.enums import RoutePreference

router = APIRouter()

@router.get("/tags", response_model=list[str], tags=["metadata"])
async def get_tags():
    return [pref.value for pref in RoutePreference]
