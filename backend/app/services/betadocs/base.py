from fastapi import HTTPException
from app.models.betadocs import BetaDocument
from app.services.utils import validate_id
from app.schemas.betadocs import RouteScheme, RouteMedia, ImageMedia, VideoMedia
from app.models.users import UserDocument

class BetaDocsBaseService:
    @staticmethod
    async def get_authorized_beta(beta_id: str, user: UserDocument) -> BetaDocument:
        """Helper to fetch beta and assert authorization."""
        beta_id = validate_id(beta_id)
        beta = await BetaDocument.get(beta_id)
        if not beta:
            raise HTTPException(status_code=404, detail="Beta not found")
        if beta.author_id != user.id and not getattr(user, 'is_superuser', False):
            raise HTTPException(status_code=403, detail="Access to beta is private")
        return beta

    @staticmethod
    def get_section(beta: BetaDocument, section_id: int, expected_type: type = None):
        """Helper to validate section index and expected type."""
        if section_id < 0 or section_id >= len(beta.items):
            raise HTTPException(status_code=400, detail="Invalid section index")
        item = beta.items[section_id]
        if expected_type and not isinstance(item, expected_type):
            raise HTTPException(status_code=400, detail=f"Item at specified index is not a {expected_type.__name__}")
        return item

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
