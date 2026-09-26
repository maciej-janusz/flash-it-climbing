import time
from datetime import datetime
import uuid
from enum import Enum
from pydantic import Field
from typing import Literal, Optional, Union, Annotated, List
from app.schemas.utils import BasicModel, IndexedModel, PyObjectId

# A scheme is stored inline in its parent document, so its overlay has to stay bounded.
MAX_HOLDS_PER_SCHEME = 200

class ItemType(str, Enum):
    DESC = "desc"
    MEDIA = "media"
    SCHEME = "scheme"

class MediaType(str, Enum):
    IMAGE = "image"
    VIDEO = "video"

class HoldType(Enum):
    LEFT = "left"
    RIGHT = "right"
    FOOT = "foot"
class Hold(BasicModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()), description="Stable identity of the hold, addressed independently of its position in holds[]")
    type: HoldType = Field(..., description="Type of hold")
    x: float = Field(..., ge=0, le=1, description="X coordinate of the hold (0-1)")
    y: float = Field(..., ge=0, le=1, description="Y coordinate of the hold (0-1)")
    size: float = Field(..., ge=0, le=1, description="Size of the hold (0-1)")
    label: str = Field("", description="Label of the hold, e.g. L1, R1, F1")
    timestamp: Optional[int] = Field(default_factory=lambda: int(time.time() * 1000), description="Timestamp of last modification for render ordering")

class ImageMedia(BasicModel):
    media_type: Literal[MediaType.IMAGE] = MediaType.IMAGE
    url: str = Field(..., description="URL of the media")
    thumbnail_url: Optional[str] = Field(None, description="URL of the thumbnail image")
    width: int = Field(..., description="Width of the image")
    height: int = Field(..., description="Height of the image")
    alt_text: str = Field("", description="Alternative text for the image")

class VideoMedia(BasicModel):
    media_type: Literal[MediaType.VIDEO] = MediaType.VIDEO
    video_url: str = Field(..., description="URL of the video")
    thumbnail_url: str = Field(..., description="URL of the thumbnail")
    duration_seconds: int = Field(0, description="Duration of the video in seconds")

class RouteMedia(BasicModel):
    item_type: Literal[ItemType.MEDIA] = ItemType.MEDIA
    id: str = Field(default_factory=lambda: str(uuid.uuid4()), description="Stable identity of this item, addressed independently of its position in items[]")
    order: int = Field(0, description="Persistent sort position among sibling items, kept in sync with array position")
    ref_id: str = Field("", description="Reference ID (e.g., M1)")
    content: Annotated[Union[ImageMedia, VideoMedia], Field(discriminator="media_type")]

class RouteDesc(BasicModel):
    item_type: Literal[ItemType.DESC] = ItemType.DESC
    id: str = Field(default_factory=lambda: str(uuid.uuid4()), description="Stable identity of this item, addressed independently of its position in items[]")
    order: int = Field(0, description="Persistent sort position among sibling items, kept in sync with array position")
    ref_id: str = Field("", description="Reference ID (e.g., T1)")
    description: str = Field("", min_length=0, max_length=20000, description="Description of the route")

class RouteScheme(BasicModel):
    item_type: Literal[ItemType.SCHEME] = ItemType.SCHEME
    id: str = Field(default_factory=lambda: str(uuid.uuid4()), description="Stable identity of this item, addressed independently of its position in items[]")
    order: int = Field(0, description="Persistent sort position among sibling items, kept in sync with array position")
    ref_id: str = Field("", description="Reference ID (e.g., S1)")
    image_url: str = Field(..., description="URL of the route scheme image")
    thumbnail_url: Optional[str] = Field(None, description="URL of the thumbnail image")
    height: int = Field(..., description="height of image")
    width: int = Field(..., description="width of image")
    holds: List[Hold] = Field([], max_length=MAX_HOLDS_PER_SCHEME, description="List of holds on the route")
    canvas_url: Optional[str] = Field(None, description="URL of the canvas image for the route scheme")

BetaItem = Annotated[Union[RouteMedia, RouteDesc, RouteScheme], Field(discriminator="item_type")]

class RouteDescCreate(BasicModel):
    item_type: Literal[ItemType.DESC] = ItemType.DESC
    id: Optional[str] = Field(None, description="Client-generated UUID for optimistic create; server generates one when omitted")
    ref_id: str = Field("", description="Reference ID; generated server-side when empty")
    description: str = Field("", max_length=20000, description="Description of the route")

    def to_item(self) -> RouteDesc:
        kwargs = {"ref_id": self.ref_id, "description": self.description}
        if self.id:
            kwargs["id"] = self.id
        return RouteDesc(**kwargs)


class ImageMediaCreate(BasicModel):
    """An image section is created empty; the file arrives via the media upload endpoint."""
    media_type: Literal[MediaType.IMAGE] = MediaType.IMAGE
    alt_text: str = Field("", max_length=512, description="Alternative text for the image")

    def to_content(self) -> ImageMedia:
        return ImageMedia(url="", thumbnail_url=None, width=0, height=0, alt_text=self.alt_text)


class VideoMediaCreate(BasicModel):
    """Only the platform URL; thumbnail and duration are resolved from the provider."""
    media_type: Literal[MediaType.VIDEO] = MediaType.VIDEO
    video_url: str = Field(..., max_length=2048, description="YouTube, Vimeo or Instagram URL")

    def to_content(self) -> VideoMedia:
        return VideoMedia(video_url=self.video_url, thumbnail_url="", duration_seconds=0)


class RouteMediaCreate(BasicModel):
    item_type: Literal[ItemType.MEDIA] = ItemType.MEDIA
    id: Optional[str] = Field(None, description="Client-generated UUID for optimistic create; server generates one when omitted")
    ref_id: str = Field("", description="Reference ID; generated server-side when empty")
    content: Annotated[Union[ImageMediaCreate, VideoMediaCreate], Field(discriminator="media_type")]

    def to_item(self) -> RouteMedia:
        kwargs = {"ref_id": self.ref_id, "content": self.content.to_content()}
        if self.id:
            kwargs["id"] = self.id
        return RouteMedia(**kwargs)


class RouteSchemeCreate(BasicModel):
    """A scheme is created without a background; image, thumbnail and canvas all arrive
    from upload endpoints."""
    item_type: Literal[ItemType.SCHEME] = ItemType.SCHEME
    id: Optional[str] = Field(None, description="Client-generated UUID for optimistic create; server generates one when omitted")
    ref_id: str = Field("", description="Reference ID; generated server-side when empty")
    holds: List[Hold] = Field([], max_length=MAX_HOLDS_PER_SCHEME, description="List of holds on the route")

    def to_item(self) -> RouteScheme:
        kwargs = {
            "ref_id": self.ref_id,
            "image_url": "",
            "thumbnail_url": None,
            "width": 0,
            "height": 0,
            "holds": self.holds,
            "canvas_url": None,
        }
        if self.id:
            kwargs["id"] = self.id
        return RouteScheme(**kwargs)


BetaItemCreate = Annotated[
    Union[RouteMediaCreate, RouteDescCreate, RouteSchemeCreate],
    Field(discriminator="item_type"),
]


class BetaSetName(BasicModel):
    name: str = Field(..., min_length=2, max_length=64, description="Name of the beta")

class BetaCreate(BasicModel):
    route_id: PyObjectId = Field(..., description="ID of the associated route")

class SectionInsert(BasicModel):
    insert_at: int = Field(-1, ge=-1, description="Position to insert the element at. -1 means at the end")
    data: BetaItemCreate = Field(..., description="Data of the beta item")


class SectionDelete(BasicModel):
    item_id: str = Field(..., description="ID of the section to delete")

class SectionReorder(BasicModel):
    ordered_ids: List[str] = Field(..., description="Full list of item ids in the desired order; must be a permutation of the document's current item ids")

class AddHold(BasicModel):
    insert_at: int = Field(-1, ge=-1, description="Position to insert the hold at. -1 means at the end")
    hold: Hold

class UpdateHold(BasicModel):
    hold: Hold

class UpdateAllHolds(BasicModel):
    holds: List[Hold] = Field(..., max_length=MAX_HOLDS_PER_SCHEME)

class UpdateText(BasicModel):
    description: str = Field(..., min_length=0, max_length=20000, description="New text for the section")

class BetaOut(IndexedModel):
    name: str = Field(..., min_length=2, max_length=64, description="Name of the document")
    items: List[BetaItem] = Field(..., description="items for this document")
    thumbnail_url: Optional[str] = Field(None, description="Thumbnail URL of the document")
    route_id: PyObjectId = Field(..., description="ID of the associated route")
    author_id: PyObjectId = Field(..., description="ID of the author")
    author_name: Optional[str] = Field(None, description="Full name of the author")
    author_picture: Optional[str] = Field(None, description="URL of the author picture")
    likes_count: int = Field(default=0, description="Number of likes")
    is_liked_by_me: bool = Field(default=False, description="Whether the current user liked this beta")
    comments_count: int = Field(default=0, description="Number of comments")
    created_at: datetime = Field(..., description="Creation date")
    updated_at: datetime = Field(..., description="Last update date")

class SchemeUpdateResponse(BasicModel):
    image_url: str = Field(..., description="URL of the route scheme image")
    height: int = Field(..., description="height of image")
    width: int = Field(..., description="width of image")

class CanvasUpdateResponse(BasicModel):
    canvas_url: Optional[str] = Field(None, description="URL of the canvas image for the route scheme")
    height: Optional[int] = Field(None, description="height of canvas")
    width: Optional[int] = Field(None, description="width of canvas")

class MediaImageUpdateResponse(BasicModel):
    url: str = Field(..., description="URL of the media image")
    width: int = Field(..., description="width of the image")
    height: int = Field(..., description="height of the image")
    alt_text: str = Field("", description="Alt text")

class MediaVideoUpdateRequest(BasicModel):
    video_url: str = Field(..., description="URL of the video to link")