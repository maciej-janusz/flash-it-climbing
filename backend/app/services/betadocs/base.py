from fastapi import HTTPException
from app.models.betadocs import BetaDocument
from app.services.utils import validate_id
from app.schemas.betadocs import RouteScheme, RouteMedia, ImageMedia, VideoMedia
from app.models.users import UserDocument
from app.core.time import utcnow

class BetaDocsBaseService:
    @staticmethod
    async def get_authorized_beta(beta_id: str, user: UserDocument) -> BetaDocument:
        """Helper to fetch beta and assert authorization."""
        beta_id = validate_id(beta_id)
        beta = await BetaDocument.get(beta_id)
        if not beta:
            raise HTTPException(status_code=404, detail="BETA_NOT_FOUND")
        if beta.author_id != user.id and not getattr(user, 'is_superuser', False):
            raise HTTPException(status_code=403, detail="BETA_ACCESS_PRIVATE")
        return beta

    @staticmethod
    def get_section(beta: BetaDocument, item_id: str, expected_type: type = None):
        """Helper to look up a section by its stable id, independent of array position."""
        item = next((i for i in beta.items if getattr(i, "id", None) == item_id), None)
        if item is None:
            raise HTTPException(status_code=404, detail="SECTION_NOT_FOUND")
        if expected_type and not isinstance(item, expected_type):
            raise HTTPException(status_code=400, detail="INVALID_SECTION_TYPE")
        return item

    @staticmethod
    def renumber_items(beta: BetaDocument) -> None:
        """Keeps each item's `order` in sync with its current array position."""
        for index, item in enumerate(beta.items):
            item.order = index

    @staticmethod
    async def commit(beta: BetaDocument) -> None:
        """Persists every pending in-memory change to `beta` behind an optimistic-
        concurrency write: every mutation path bumps `version`, so no write — whether
        it touches the item list, a single item's fields, or a hold inside a scheme —
        can silently overwrite a concurrent one. A version mismatch raises 409 instead."""
        result = await BetaDocument.get_motor_collection().update_one(
            {"_id": beta.id, "version": beta.version},
            {
                "$set": {
                    "items": [i.model_dump(by_alias=True) for i in beta.items],
                    "thumbnail_url": beta.thumbnail_url,
                    "updated_at": utcnow(),
                },
                "$inc": {"version": 1},
            },
        )
        if result.modified_count == 0:
            raise HTTPException(status_code=409, detail="DOCUMENT_VERSION_CONFLICT")
        beta.version += 1

    @staticmethod
    def sync_thumbnail(beta: BetaDocument) -> None:
        """Iterates over beta items and sets the thumbnail to the first available image or video thumbnail."""
        for item in beta.items:
            if isinstance(item, RouteScheme):
                if getattr(item, "thumbnail_url", None):
                    beta.thumbnail_url = item.thumbnail_url
                    return
            elif isinstance(item, RouteMedia):
                if isinstance(item.content, ImageMedia):
                    if getattr(item.content, "thumbnail_url", None):
                        beta.thumbnail_url = item.content.thumbnail_url
                        return
                elif isinstance(item.content, VideoMedia) and item.content.thumbnail_url:
                    beta.thumbnail_url = item.content.thumbnail_url
                    return
                elif isinstance(item.content, dict):
                    if item.content.get("thumbnail_url"):
                        beta.thumbnail_url = item.content.get("thumbnail_url")
                        return
        
        # If no thumbnail is found
        beta.thumbnail_url = ""
