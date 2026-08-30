from typing import Annotated, Any, Dict, List, Optional
from fastapi import Body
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


class BoundsBox(BasicModel):
    sw_lat: float
    sw_lng: float
    ne_lat: float
    ne_lng: float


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

class ResolvedLocation(BasicModel):
    location: Optional[GeoPoint] = Field(None, description="Coordinates resolved from the short link, if any")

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


MAX_BATCH_SIZE = 500

# The batch endpoints take raw objects and validate each one themselves, so one bad
# entry is reported as a skip instead of 422-ing the whole paste. This is the shape
# they are validated against: RouteCreate and CragCreate respectively.
BatchEntries = Annotated[List[Dict[str, Any]], Body(max_length=MAX_BATCH_SIZE)]


class BatchSkipReason(str, Enum):
    DUPLICATE = "duplicate"
    UNKNOWN_PARENT = "unknown_parent"
    INVALID = "invalid"


class BatchSkip(BasicModel):
    index: int = Field(..., ge=0, description="Position in the submitted list")
    name: str = Field(..., description="Name of the entry that was not added")
    reason: BatchSkipReason
    message: Optional[str] = Field(None, description="Which field was wrong, when the entry failed validation")


class BatchRouteResult(BasicModel):
    """Outcome of a batch insert, entry by entry.

    A bulk paste almost always contains entries that are already in the database.
    Failing the whole request over one of them — and leaving the caller unable to tell
    which ones landed — makes the batch endpoints unusable for what they are for.
    """
    created: List[RouteOut] = Field(default_factory=list)
    skipped: List[BatchSkip] = Field(default_factory=list)


class BatchCragResult(BasicModel):
    created: List[CragOut] = Field(default_factory=list)
    skipped: List[BatchSkip] = Field(default_factory=list)
