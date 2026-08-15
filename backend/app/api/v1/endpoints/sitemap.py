from fastapi import APIRouter
from app.models.routebase import RouteDocument, CragDocument
from app.models.betadocs import BetaDocument
from app.models.topos import TopoDocument
from typing import List, Dict, Any

router = APIRouter()

@router.get("", response_model=Dict[str, List[str]])
async def get_sitemap_ids():
    routes = await RouteDocument.get_motor_collection().find({}, {"_id": 1}).to_list(length=None)
    crags = await CragDocument.get_motor_collection().find({}, {"_id": 1}).to_list(length=None)
    betas = await BetaDocument.get_motor_collection().find({}, {"_id": 1}).to_list(length=None)
    topos = await TopoDocument.get_motor_collection().find({}, {"_id": 1}).to_list(length=None)
    
    return {
        "routes": [str(r["_id"]) for r in routes],
        "crags": [str(c["_id"]) for c in crags],
        "betas": [str(b["_id"]) for b in betas],
        "topos": [str(t["_id"]) for t in topos],
    }
