from typing import Optional
from pydantic import Field, model_validator
from app.schemas.utils import PyObjectId, IndexedModel, BasicModel
from enum import Enum

class RouteType(Enum):
    BOULDER = "boulder"
    LEAD = "lead"

class RouteCreate(BasicModel):
    name: str = Field(..., min_length=2, max_length=64, description="Name of the route")
    grade: str = Field(..., min_length=2, max_length=3, description="Grade of the route", pattern=r"^[4-9][a-cA-C]\+?$")
    crag_id: PyObjectId = Field(..., description="ID of the associated crag")
    type: RouteType = Field(..., description="Either lead or boulder")

    @model_validator(mode='after')
    def validate_grade_casing(self) -> 'RouteCreate':
        if self.type == RouteType.BOULDER and any(c.islower() for c in self.grade if c.isalpha()):
            raise ValueError("Boulder grades must use uppercase letters (e.g., 7A+).")
        if self.type == RouteType.LEAD and any(c.isupper() for c in self.grade if c.isalpha()):
            raise ValueError("Lead grades must use lowercase letters (e.g., 7a+).")
        return self

class GeoPoint(BasicModel):
    type: str = Field("Point", pattern="^Point$")
    coordinates: list[float] = Field(..., min_length=2, max_length=2, description="[longitude, latitude]")


class RouteOut(RouteCreate, IndexedModel):
    crag_name: str = Field(..., min_length=2, max_length=64, description="Name of the associated crag")
    beta_cnt: int = 0

class CragCreate(BasicModel):
    name: str = Field(..., min_length=2, max_length=64, description="Name of the crag")
    area: str = Field(..., min_length=2, max_length=64, description="area of the crag")
    country_id: PyObjectId = Field(..., description="ID of the associated country")
    description: Optional[str] = Field(None, min_length=2, max_length=512, description="Description of the crag")
    location: Optional[GeoPoint] = Field(None, description="GeoJSON Point representing coordinates")

class CragUpdateLocation(BasicModel):
    location: GeoPoint = Field(..., description="GeoJSON Point representing coordinates")

class RouteUpdate(BasicModel):
    name: Optional[str] = Field(None, min_length=2, max_length=64)
    grade: Optional[str] = Field(None, min_length=2, max_length=3, pattern=r"^[4-9][a-cA-C]\+?$")
    type: Optional[RouteType] = None

class CragUpdate(BasicModel):
    name: Optional[str] = Field(None, min_length=2, max_length=64)
    area: Optional[str] = Field(None, min_length=2, max_length=64)
    description: Optional[str] = Field(None, max_length=512)

class CragOut(CragCreate, IndexedModel):
    country_name: str = Field(..., min_length=2, max_length=64, description="Country where the crag is located")
    routes_cnt: int = 0
    beta_cnt: int = 0



class CountryOut(IndexedModel):
    name: str = Field(..., min_length=2, max_length=64,  description="Name of the country")
    flag: str
