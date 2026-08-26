from typing import Annotated, TypeVar
from fastapi import Query
from pydantic import BaseModel, Field, ConfigDict, PlainSerializer, WithJsonSchema
from beanie import PydanticObjectId

MAX_PAGE_SIZE = 100

Page = Annotated[int, Query(ge=1, description="1-based page number")]
Limit = Annotated[int, Query(ge=1, le=MAX_PAGE_SIZE, description="Items per page")]
SearchQuery = Annotated[str, Query(min_length=1, max_length=128)]

MAX_COMPLETE_SET = 1000

PyObjectId = Annotated[
    PydanticObjectId,
    PlainSerializer(lambda x: str(x), return_type=str),
    WithJsonSchema({"type": "string", "example": "65f1a2b3c4d5e6f7a8b9c0d1"})
]

T = TypeVar("T")
Hidden = Annotated[T, Field(exclude=True)]

TagSlug = Annotated[str, Field(min_length=1, max_length=40, pattern=r"^[a-z0-9]+(?:-[a-z0-9]+)*$")]

MAX_TAGS_PER_FIELD = 30

class BasicModel(BaseModel):
    model_config = ConfigDict(
        from_attributes=True,
        populate_by_name=True,
        arbitrary_types_allowed=True,
        use_enum_values=True
    )

class IndexedModel(BasicModel):
    id: PyObjectId = Field(alias="_id")