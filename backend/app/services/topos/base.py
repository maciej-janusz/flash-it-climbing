from fastapi import HTTPException
from typing import TypeVar, Type
from app.models.topos import TopoDocument
from app.models.users import UserDocument
from app.schemas.topos import TopoItem, TopoScheme, TopoMedia, ImageMedia, VideoMedia
from app.services.utils import validate_id

T = TypeVar('T', bound=TopoItem)

class ToposBaseService:
    @staticmethod
    async def get_authorized_topo(topo_id: str, user: UserDocument) -> TopoDocument:
        topo_id = validate_id(topo_id)
        topo = await TopoDocument.get(topo_id)
        if not topo:
            raise HTTPException(status_code=404, detail="Topo not found")
        if topo.author_id != user.id:
            raise HTTPException(status_code=403, detail="Forbidden")
        return topo

    @staticmethod
    def get_section(topo: TopoDocument, section_index: int, expected_type: Type[T]) -> T:
        if len(topo.items) <= section_index or section_index < 0:
            raise HTTPException(status_code=400, detail="Invalid section index")
        
        item = topo.items[section_index]
        if not isinstance(item, expected_type):
            raise HTTPException(status_code=400, detail=f"Section is not a {expected_type.__name__}")
        return item

    @staticmethod
    def sync_thumbnail(topo: TopoDocument):
        for item in topo.items:
            if isinstance(item, TopoScheme) and item.thumbnail_url:
                topo.thumbnail_url = item.thumbnail_url
                return
            elif isinstance(item, TopoMedia) and isinstance(item.content, ImageMedia) and item.content.thumbnail_url:
                topo.thumbnail_url = item.content.thumbnail_url
                return
            elif isinstance(item, TopoMedia) and isinstance(item.content, VideoMedia) and item.content.thumbnail_url:
                topo.thumbnail_url = item.content.thumbnail_url
                return
        topo.thumbnail_url = None
