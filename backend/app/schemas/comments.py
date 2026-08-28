from datetime import datetime
from typing import Optional

from pydantic import Field, model_validator

from app.schemas.utils import BasicModel, IndexedModel, PyObjectId


class CommentCreate(BasicModel):
    content: str = Field(..., min_length=1, max_length=2000)
    parent_comment_id: Optional[str] = Field(None, description="ID of the comment being replied to, if any")


class CommentOut(IndexedModel):
    author_id: PyObjectId
    author_name: Optional[str] = None
    author_picture: Optional[str] = None
    content: Optional[str] = None
    parent_comment_id: Optional[PyObjectId] = None
    created_at: datetime
    is_deleted: bool = False

    @model_validator(mode="after")
    def hide_deleted_content(self) -> "CommentOut":
        if self.is_deleted:
            self.content = None
        return self


class BetaCommentOut(CommentOut):
    beta_id: PyObjectId


class TopoCommentOut(CommentOut):
    topo_id: PyObjectId
