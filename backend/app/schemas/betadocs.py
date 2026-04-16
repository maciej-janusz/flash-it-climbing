from enum import Enum
from pydantic import Field
from typing import Literal, Optional, Union, Annotated, List
from app.schemas.utils import BasicModel, IndexedModel, PyObjectId

class ItemType(str, Enum):
    DESC = "desc"
    MEDIA = "media"
    SCHEME = "scheme"

class MediaType(str, Enum):
    IMAGE = "image"
    VIDEO = "video"

class HoldType(Enum):
    CRIMP = "crimp"
    JUG = "jug"
    SLOPER = "sloper"
    PINCH = "pinch"
    POCKET = "pocket"

class Hold(BasicModel):
    type: HoldType = Field(..., description="Type of hold")
    x: float = Field(..., ge=0, le=1, description="X coordinate of the hold (0-1)")
    y: float = Field(..., ge=0, le=1, description="Y coordinate of the hold (0-1)")
    size: float = Field(..., ge=0, le=1, description="Size of the hold (0-1)")
    angle: float = Field(..., ge=0, le=360, description="Angle of the hold in degrees")

class ImageMedia(BasicModel):
    media_type: Literal[MediaType.IMAGE] = MediaType.IMAGE
    url: str = Field(..., description="URL of the media")
    alt_text: str

class VideoMedia(BasicModel):
    media_type: Literal[MediaType.VIDEO] = MediaType.VIDEO
    video_url: str = Field(..., description="URL of the video")
    thumbnail_url: str = Field(..., description="URL of the thumbnail")
    duration_seconds: int

class RouteMedia(BasicModel):
    item_type: Literal[ItemType.MEDIA] = ItemType.MEDIA
    content: Annotated[Union[ImageMedia, VideoMedia], Field(discriminator="media_type")]

class RouteDesc(BasicModel):
    item_type: Literal[ItemType.DESC] = ItemType.DESC
    description: str = Field(..., min_length=2, max_length=512, description="Description of the route")

class RouteScheme(BasicModel):
    item_type: Literal[ItemType.SCHEME] = ItemType.SCHEME
    image_url: str = Field(..., description="URL of the route scheme image")
    height: int = Field(..., description="height of image")
    width: int = Field(..., description="width of image")
    holds: List[Hold] = Field([], description="List of holds on the route")
    canvas_url: Optional[str] = Field(None, description="URL of the canvas image for the route scheme")

class BetaItem(BasicModel):
    item_type: ItemType = Field(..., description="Type of the beta item")
    data: Union[RouteMedia, RouteDesc, RouteScheme] = Field(..., description="Data of the beta item")

class BetaSetName(BasicModel):
    name: str = Field(..., min_length=2, max_length=64, description="Name of the beta")

class BetaCreate(BetaSetName):
    route_id: PyObjectId = Field(..., description="ID of the associated route")

class BaseBetaInsert(BasicModel):
    order: int = Field(-1, description="Order of the element. -1 means at the end")
    item: Annotated[Union[RouteMedia, RouteDesc, RouteScheme], Field(discriminator="item_type")]
    

class BetaDelete(BasicModel):
    order: int = Field(-1, description="Order of the element. -1 means at the end")

class SchemeSetImage(BasicModel):
    scheme_id: int = Field(..., description="id of scheme in current project")
    image_url: str = Field(..., description="URL of the route scheme image")
    height: int = Field(..., description="height of image")
    width: int = Field(..., description="width of image")

class SchemeUpdateCanvas(BasicModel):
    scheme_id: int = Field(..., description="id of scheme in current project")
    canvas_url: str = Field(None, description="URL of the canvas image for the route scheme")

class AddHold(BasicModel):
    scheme_id: int = Field(..., description="id of scheme in current project")
    order: int = Field(-1, description="Order of the hold. -1 means at the end")
    hold: Hold

class RemoveHold(BasicModel):
    scheme_id: int = Field(..., description="id of scheme in current project")
    order: int = Field(-1, description="Order of the hold. -1 means at the end")

class UpdateHold(AddHold):
    pass

class InsertText(BasicModel):
    pos: int
    text: str

class DeleteText(BasicModel):
    pos: int
    num_of_chars: int

class UpdateText(BasicModel):
    desc_id: int = Field(..., description="id of desc in current project")
    delete: Optional[InsertText]
    insert: Optional[DeleteText]

class BetaOut(IndexedModel):
    name: str = Field(..., min_length=2, max_length=64, description="Name of the document")
    items: List[BetaItem] = Field(..., description="items for this document")
    route_id: PyObjectId = Field(..., description="ID of the associated route")