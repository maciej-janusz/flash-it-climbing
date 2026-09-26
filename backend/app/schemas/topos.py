from datetime import datetime
import uuid
from enum import Enum
from pydantic import Field
from typing import Literal, Optional, Union, Annotated, List
from app.schemas.utils import BasicModel, IndexedModel, PyObjectId, TagSlug, MAX_TAGS_PER_FIELD

# A scheme is stored inline in its parent document, so its overlay has to stay bounded.
MAX_LINES_PER_SCHEME = 200
MAX_POINTS_PER_LINE = 100

class ItemType(str, Enum):
    DESC = "desc"
    MEDIA = "media"
    SCHEME = "scheme"

class MediaType(str, Enum):
    IMAGE = "image"
    VIDEO = "video"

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

class TopoMedia(BasicModel):
    item_type: Literal[ItemType.MEDIA] = ItemType.MEDIA
    id: str = Field(default_factory=lambda: str(uuid.uuid4()), description="Stable identity of this item, addressed independently of its position in items[]")
    order: int = Field(0, description="Persistent sort position among sibling items, kept in sync with array position")
    ref_id: str = Field("", description="Reference ID")
    content: Annotated[Union[ImageMedia, VideoMedia], Field(discriminator="media_type")]

class TopoDesc(BasicModel):
    item_type: Literal[ItemType.DESC] = ItemType.DESC
    id: str = Field(default_factory=lambda: str(uuid.uuid4()), description="Stable identity of this item, addressed independently of its position in items[]")
    order: int = Field(0, description="Persistent sort position among sibling items, kept in sync with array position")
    ref_id: str = Field("", description="Reference ID")
    description: str = Field("", min_length=0, max_length=20000, description="Description")

class TopoPoint(BasicModel):
    x: float = Field(..., ge=0, le=1, description="X coordinate percentage (0-1)")
    y: float = Field(..., ge=0, le=1, description="Y coordinate percentage (0-1)")

class TopoRouteMetadata(BasicModel):
    length: Optional[int] = Field(None, ge=0, description="Length [m]")
    safety: Optional[str] = Field(None, description="Route safety")
    formations: List[TagSlug] = Field(default_factory=list, max_length=MAX_TAGS_PER_FIELD, description="Formation tag slugs")
    styles: List[TagSlug] = Field(default_factory=list, max_length=MAX_TAGS_PER_FIELD, description="Climbing style tag slugs")
    bolts_count: Optional[int] = Field(None, ge=0, description="Liczba wpinek podana przez autora")

class TopoLine(BasicModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()), description="Stable identity of the line, addressed independently of its position in lines[]")
    route_id: Optional[PyObjectId] = Field(None, description="ID of the associated route")
    number: Optional[int] = Field(None, description="Number of the route on the topo")
    points: List[TopoPoint] = Field([], max_length=MAX_POINTS_PER_LINE, description="Vector points making up the polyline")
    metadata: TopoRouteMetadata = Field(default_factory=TopoRouteMetadata)

class TopoScheme(BasicModel):
    item_type: Literal[ItemType.SCHEME] = ItemType.SCHEME
    id: str = Field(default_factory=lambda: str(uuid.uuid4()), description="Stable identity of this item, addressed independently of its position in items[]")
    order: int = Field(0, description="Persistent sort position among sibling items, kept in sync with array position")
    ref_id: str = Field("", description="Reference ID")
    image_url: str = Field(..., description="URL of the topo background image")
    thumbnail_url: Optional[str] = Field(None, description="URL of the thumbnail image")
    height: int = Field(..., description="height of image")
    width: int = Field(..., description="width of image")
    lines: List[TopoLine] = Field([], max_length=MAX_LINES_PER_SCHEME, description="Vector lines representing routes")

TopoItem = Annotated[Union[TopoMedia, TopoDesc, TopoScheme], Field(discriminator="item_type")]


class TopoDescCreate(BasicModel):
    item_type: Literal[ItemType.DESC] = ItemType.DESC
    id: Optional[str] = Field(None, description="Client-generated UUID for optimistic create; server generates one when omitted")
    ref_id: str = Field("", description="Reference ID; generated server-side when empty")
    description: str = Field("", max_length=20000)

    def to_item(self) -> TopoDesc:
        kwargs = {"ref_id": self.ref_id, "description": self.description}
        if self.id:
            kwargs["id"] = self.id
        return TopoDesc(**kwargs)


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


class TopoMediaCreate(BasicModel):
    item_type: Literal[ItemType.MEDIA] = ItemType.MEDIA
    id: Optional[str] = Field(None, description="Client-generated UUID for optimistic create; server generates one when omitted")
    ref_id: str = Field("", description="Reference ID; generated server-side when empty")
    content: Annotated[Union[ImageMediaCreate, VideoMediaCreate], Field(discriminator="media_type")]

    def to_item(self) -> TopoMedia:
        kwargs = {"ref_id": self.ref_id, "content": self.content.to_content()}
        if self.id:
            kwargs["id"] = self.id
        return TopoMedia(**kwargs)


class TopoSchemeCreate(BasicModel):
    """A scheme is created without a background; the image arrives from an upload."""
    item_type: Literal[ItemType.SCHEME] = ItemType.SCHEME
    id: Optional[str] = Field(None, description="Client-generated UUID for optimistic create; server generates one when omitted")
    ref_id: str = Field("", description="Reference ID; generated server-side when empty")
    lines: List[TopoLine] = Field([], max_length=MAX_LINES_PER_SCHEME, description="Vector lines representing routes")

    def to_item(self) -> TopoScheme:
        kwargs = {
            "ref_id": self.ref_id,
            "image_url": "",
            "thumbnail_url": None,
            "width": 0,
            "height": 0,
            "lines": self.lines,
        }
        if self.id:
            kwargs["id"] = self.id
        return TopoScheme(**kwargs)


TopoItemCreate = Annotated[
    Union[TopoMediaCreate, TopoDescCreate, TopoSchemeCreate],
    Field(discriminator="item_type"),
]


class TopoSetName(BasicModel):
    name: str = Field(..., min_length=2, max_length=64, description="Name of the topo")

class TopoCreate(BasicModel):
    crag_id: PyObjectId = Field(..., description="ID of the associated crag")

class SectionInsert(BasicModel):
    insert_at: int = Field(-1, ge=-1, description="Position to insert the element at. -1 means at the end")
    data: TopoItemCreate = Field(..., description="Data of the topo item")

class SectionDelete(BasicModel):
    item_id: str = Field(..., description="ID of the section to delete")

class SectionReorder(BasicModel):
    ordered_ids: List[str] = Field(..., description="Full list of item ids in the desired order; must be a permutation of the document's current item ids")

class UpdateText(BasicModel):
    description: str = Field(..., min_length=0, max_length=20000)

class TopoOut(IndexedModel):
    name: str = Field(..., min_length=2, max_length=64, description="Name of the document")
    items: List[TopoItem] = Field(..., description="items for this document")
    thumbnail_url: Optional[str] = Field(None, description="Thumbnail URL of the document")
    crag_id: PyObjectId = Field(..., description="ID of the associated crag")
    author_id: PyObjectId = Field(..., description="ID of the author")
    author_name: Optional[str] = Field(None, description="Full name of the author")
    author_picture: Optional[str] = Field(None, description="URL of the author's picture")
    likes_count: int = Field(default=0, description="Number of likes")
    is_liked_by_me: bool = Field(default=False, description="Whether the current user liked this topo")
    comments_count: int = Field(default=0, description="Number of comments")
    created_at: datetime = Field(..., description="Creation date")
    updated_at: datetime = Field(..., description="Last update date")

class SchemeUpdateResponse(BasicModel):
    image_url: str = Field(..., description="URL of the topo scheme image")
    height: int = Field(..., description="height of image")
    width: int = Field(..., description="width of image")

class TopoLinesUpdate(BasicModel):
    lines: List[TopoLine] = Field(..., description="Complete array of lines for a scheme")

class MediaImageUpdateResponse(BasicModel):
    url: str = Field(..., description="URL of the media image")
    width: int = Field(..., description="width of the image")
    height: int = Field(..., description="height of the image")
    alt_text: str = Field("", description="Alt text")

class MediaVideoUpdateRequest(BasicModel):
    video_url: str = Field(..., description="URL of the video to link")
