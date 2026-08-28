from datetime import datetime
from typing import Optional

from app.core.time import utcnow
from beanie import Document, PydanticObjectId
from pymongo import IndexModel
from pydantic import Field


class BetaComment(Document):
    beta_id: PydanticObjectId = Field(..., description="ID of the commented beta")
    parent_comment_id: Optional[PydanticObjectId] = Field(None, description="Parent comment, or None for a top-level comment")
    author_id: PydanticObjectId = Field(..., description="ID of the comment author")
    author_name: Optional[str] = Field(None, description="Denormalized author name")
    author_picture: Optional[str] = Field(None, description="Denormalized author picture")
    content: str = Field(..., description="Comment text")
    created_at: datetime = Field(default_factory=utcnow)
    is_deleted: bool = False

    class Settings:
        name = "beta_comments"
        indexes = [
            IndexModel([("beta_id", 1), ("created_at", 1)]),
            IndexModel([("author_id", 1)]),
        ]


class TopoComment(Document):
    topo_id: PydanticObjectId = Field(..., description="ID of the commented topo")
    parent_comment_id: Optional[PydanticObjectId] = Field(None, description="Parent comment, or None for a top-level comment")
    author_id: PydanticObjectId = Field(..., description="ID of the comment author")
    author_name: Optional[str] = Field(None, description="Denormalized author name")
    author_picture: Optional[str] = Field(None, description="Denormalized author picture")
    content: str = Field(..., description="Comment text")
    created_at: datetime = Field(default_factory=utcnow)
    is_deleted: bool = False

    class Settings:
        name = "topo_comments"
        indexes = [
            IndexModel([("topo_id", 1), ("created_at", 1)]),
            IndexModel([("author_id", 1)]),
        ]
