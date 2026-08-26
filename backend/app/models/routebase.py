from typing import Optional, List
import pymongo
from pymongo import IndexModel
from beanie import PydanticObjectId
from pydantic import Field, model_validator
from app.models.utils import BaseDocument
from app.schemas.routebase import RouteType, GeoPoint
from beanie import Document
from datetime import datetime
from app.core.time import utcnow
from typing import Dict

class RouteDocument(BaseDocument):
    name: str = Field(..., min_length=2, max_length=64, description="Name of the route")
    grade: str = Field(..., min_length=2, max_length=3, description="Grade of the route", pattern=r"^[4-9][a-cA-C]\+?$")
    crag_id: PydanticObjectId = Field(..., description="ID of the associated crag")
    crag_name: str = Field(..., min_length=2, max_length=64, description="Name of the associated crag")
    type: RouteType = Field(..., description="Either lead or boulder")
    search_tokens: List[str] = []
    tag_stats: Dict[str, int] = Field(default_factory=dict, description="Counts of tags from BetaDocs and TopoDocs")
    beta_cnt: int = Field(0, description="Total number of betas for this route")

    @model_validator(mode='after')
    def validate_grade_casing(self) -> 'RouteDocument':
        if self.type == RouteType.BOULDER and any(c.islower() for c in self.grade if c.isalpha()):
            raise ValueError("Boulder grades must use uppercase letters (e.g., 7A+).")
        if self.type == RouteType.LEAD and any(c.isupper() for c in self.grade if c.isalpha()):
            raise ValueError("Lead grades must use lowercase letters (e.g., 7a+).")
        return self

    class Settings:
        name = "routes"
        indexes = [
            IndexModel([("type", 1)]),
            IndexModel([("crag_id", 1)]),
            IndexModel([("search_tokens", 1)]),
            IndexModel([("beta_cnt", -1)]),
            IndexModel(
                [
                    ("name", 1), 
                    ("grade", 1), 
                    ("crag_name", 1), 
                    ("crag_country", 1)
                ],
                unique = True
            )
        ]


class CragDocument(BaseDocument):
    name: str = Field(..., min_length=2, max_length=64, description="Name of the crag")
    area: str = Field(..., min_length=2, max_length=64, description="area of the crag")
    country_id: PydanticObjectId = Field(..., description="ID of the associated country")
    country_name: str = Field(..., min_length=2, max_length=64, description="Country where the crag is located")
    description: Optional[str] = Field(None, min_length=2, max_length=512, description="Description of the crag")
    location: Optional[GeoPoint] = Field(None, description="GeoJSON Point representing coordinates")
    search_tokens: List[str] = []
    routes_cnt: int = Field(0, description="Total number of routes in this crag")
    beta_cnt: int = Field(0, description="Total number of betas across all routes in this crag")

    class Settings:
        name = "crags"
        indexes = [
            IndexModel([("country_id", 1)]),
            IndexModel([("location", pymongo.GEOSPHERE)]),
            IndexModel([("beta_cnt", -1), ("routes_cnt", -1)]),
            IndexModel(
                [
                    ("name", 1), 
                    ("area", 1), 
                    ("country_name", 1)
                ], 
                unique = True
            ),
        ]

class CountryDocument(BaseDocument):
    name: str = Field(..., min_length=2, max_length=64,  description="Name of the country")
    flag: str

    class Settings:
        name = "countries"
        indexes = [IndexModel([("name", 1)], unique=True)]

class CragLocationHistory(Document):
    crag_id: PydanticObjectId
    user_id: PydanticObjectId
    old_location: Optional[GeoPoint] = None
    new_location: Optional[GeoPoint] = None
    changed_at: datetime = Field(default_factory=utcnow)

    class Settings:
        name = "crag_location_history"
        indexes = [
            IndexModel([("crag_id", 1), ("changed_at", -1)])
        ]
