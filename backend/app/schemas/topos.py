from datetime import datetime
import uuid
from enum import Enum
from pydantic import Field
from typing import Literal, Optional, Union, Annotated, List
from app.schemas.utils import BasicModel, IndexedModel, PyObjectId

class FormationType(str, Enum):
    OVERHANG = "overhang"
    ROOF = "roof"
    VERTICAL = "vertical"
    SLAB = "slab"
    DIHEDRAL = "dihedral"
    CRACK = "crack"
    CHIMNEY = "chimney"

class StyleType(str, Enum):
    CRIMPY = "crimpy"
    SLOPERY = "slopery"
    PINCHY = "pinchy"
    POCKETY = "pockety"
    JUGGY = "juggy"
    POWERFUL = "powerful"
    TECHNICAL = "technical"
    DYNAMIC = "dynamic"
    STATIC = "static"
    ENDURANCE = "endurance"
    BALANCE = "balance"
    SHOULDERY = "shouldery"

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
    ref_id: str = Field("", description="Reference ID")
    content: Annotated[Union[ImageMedia, VideoMedia], Field(discriminator="media_type")]

class TopoDesc(BasicModel):
    item_type: Literal[ItemType.DESC] = ItemType.DESC
    ref_id: str = Field("", description="Reference ID")
    description: str = Field("", min_length=0, max_length=20000, description="Description")

class TopoPoint(BasicModel):
    x: float = Field(..., ge=0, le=1, description="X coordinate percentage (0-1)")
    y: float = Field(..., ge=0, le=1, description="Y coordinate percentage (0-1)")

class TopoRouteMetadata(BasicModel):
    length: Optional[int] = Field(None, description="Długość drogi w metrach w ocenie autora Topo")
    safety: Optional[str] = Field(None, description="np. 'Dobre spity', 'Runout', 'Niebezpieczna'")
    formations: List[FormationType] = Field([], description="Formacja skały, np. pion, przewieszenie")
    styles: List[StyleType] = Field([], description="Styl wspinania, np. techniczny, siłowy")
    bolts_count: Optional[int] = Field(None, description="Liczba wpinek podana przez autora")

class TopoLine(BasicModel):
    id: str = Field(default_factory=lambda: uuid.uuid4().hex[:8], description="Unique ID of the line")
    route_id: Optional[PyObjectId] = Field(None, description="ID of the associated route")
    number: Optional[int] = Field(None, description="Number of the route on the topo")
    points: List[TopoPoint] = Field([], description="Vector points making up the polyline")
    metadata: TopoRouteMetadata = Field(default_factory=TopoRouteMetadata)

class TopoScheme(BasicModel):
    item_type: Literal[ItemType.SCHEME] = ItemType.SCHEME
    ref_id: str = Field("", description="Reference ID")
    image_url: str = Field(..., description="URL of the topo background image")
    thumbnail_url: Optional[str] = Field(None, description="URL of the thumbnail image")
    height: int = Field(..., description="height of image")
    width: int = Field(..., description="width of image")
    lines: List[TopoLine] = Field([], description="Vector lines representing routes")

TopoItem = Annotated[Union[TopoMedia, TopoDesc, TopoScheme], Field(discriminator="item_type")]

class TopoSetName(BasicModel):
    name: str = Field(..., min_length=2, max_length=64, description="Name of the topo")

class TopoCreate(BasicModel):
    crag_id: PyObjectId = Field(..., description="ID of the associated crag")

class SectionInsert(BasicModel):
    order: int = Field(-1, ge=-1, description="Order of the element. -1 means at the end")
    data: TopoItem = Field(..., description="Data of the topo item")

class SectionDelete(BasicModel):
    order: int = Field(..., ge=0, description="Order of the element")

class SectionReorder(BasicModel):
    old_order: int = Field(..., ge=0, description="Current order of the element")
    new_order: int = Field(..., ge=0, description="New order of the element")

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
