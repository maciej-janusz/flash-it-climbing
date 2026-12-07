from fastapi import HTTPException
from app.models.betadocs import BetaDocument
from app.services.utils import validate_id
from app.schemas.betadocs import RouteScheme, RouteMedia, ImageMedia, VideoMedia
from app.models.users import UserDocument
from app.services.doc_versioning import versioned_update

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
        """Persists every pending in-memory change to `beta`'s items behind the
        document's optimistic-concurrency guard (see app.services.doc_versioning):
        a write based on a stale version is rejected with 409 instead of silently
        overwriting a concurrent one."""
        await versioned_update(beta, {
            "items": [i.model_dump(by_alias=True) for i in beta.items],
            "thumbnail_url": beta.thumbnail_url,
        })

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
