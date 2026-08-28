from typing import List, Optional

from pymongo import IndexModel
from beanie import PydanticObjectId
from pydantic import Field
from app.models.utils import BaseDocument
from app.schemas.betadocs import BetaItem

class BetaDocument(BaseDocument):
    name: str = Field(..., min_length=2, max_length=64, description="Name of the document")
    items: List[BetaItem] = Field([], description="items for this document")
    thumbnail_url: Optional[str] = Field(None, description="Thumbnail URL of the document")
    route_id: PydanticObjectId = Field(..., description="ID of the associated route")
    author_id: PydanticObjectId = Field(..., description="ID of the author")
    author_name: Optional[str] = Field(None, description="Denormalized author name")
    author_picture: Optional[str] = Field(None, description="Denormalized author picture")
    likes_count: int = Field(default=0, description="Number of likes")
    comments_count: int = Field(default=0, description="Number of comments")
    version: int = Field(default=0, description="Version for optimistic concurrency")

    class Settings:
        name = "betadocs"
        indexes = [
            IndexModel(
                [
                    ("author_id", 1), 
                ]
            ),
            IndexModel(
                [
                    ("route_id", 1), 
                ]
            ),
            IndexModel(
                [
                    ("route_id", 1), 
                    ("name", 1)
                ],
                unique = True
            )
        ]