from fastapi import HTTPException
from typing import TypeVar, Type
from app.models.topos import TopoDocument
from app.models.users import UserDocument
from app.schemas.topos import TopoItem, TopoScheme, TopoMedia, ImageMedia, VideoMedia
from app.services.utils import validate_id
from app.core.time import utcnow

T = TypeVar('T', bound=TopoItem)

class ToposBaseService:
    @staticmethod
    async def get_authorized_topo(topo_id: str, user: UserDocument) -> TopoDocument:
        topo_id = validate_id(topo_id)
        topo = await TopoDocument.get(topo_id)
        if not topo:
            raise HTTPException(status_code=404, detail="TOPO_NOT_FOUND")
        if topo.author_id != user.id:
            raise HTTPException(status_code=403, detail="NOT_AUTHORIZED")
        return topo

    @staticmethod
    def get_section(topo: TopoDocument, item_id: str, expected_type: Type[T]) -> T:
        """Looks up a section by its stable id, independent of array position."""
        item = next((i for i in topo.items if getattr(i, "id", None) == item_id), None)
        if item is None:
            raise HTTPException(status_code=404, detail="SECTION_NOT_FOUND")
        if not isinstance(item, expected_type):
            raise HTTPException(status_code=400, detail="INVALID_SECTION_TYPE")
        return item

    @staticmethod
    def renumber_items(topo: TopoDocument) -> None:
        """Keeps each item's `order` in sync with its current array position."""
        for index, item in enumerate(topo.items):
            item.order = index

    @staticmethod
    async def commit(topo: TopoDocument) -> None:
        """Persists every pending in-memory change to `topo` behind an optimistic-
        concurrency write: every mutation path bumps `version`, so no write can
        silently overwrite a concurrent one. A version mismatch raises 409 instead."""
        result = await TopoDocument.get_motor_collection().update_one(
            {"_id": topo.id, "version": topo.version},
            {
                "$set": {
                    "items": [i.model_dump(by_alias=True) for i in topo.items],
                    "thumbnail_url": topo.thumbnail_url,
                    "updated_at": utcnow(),
                },
                "$inc": {"version": 1},
            },
        )
        if result.modified_count == 0:
            raise HTTPException(status_code=409, detail="DOCUMENT_VERSION_CONFLICT")
        topo.version += 1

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
