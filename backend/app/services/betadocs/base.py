from fastapi import HTTPException
from app.models.betadocs import BetaDocument
from app.services.utils import validate_id

class BetaDocsBaseService:
    @staticmethod
    async def get_authorized_beta(beta_id: str, user_id: str) -> BetaDocument:
        """Helper to fetch beta and assert authorization."""
        beta_id = validate_id(beta_id)
        beta = await BetaDocument.get(beta_id)
        if not beta:
            raise HTTPException(status_code=404, detail="Beta not found")
        if beta.author_id != user_id:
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
        from app.schemas.betadocs import RouteScheme, RouteMedia, ImageMedia, VideoMedia
        for item in beta.items:
            if isinstance(item, RouteScheme) and item.image_url:
                beta.thumbnail_url = item.image_url
                return
            elif isinstance(item, RouteMedia):
                if isinstance(item.content, ImageMedia) and getattr(item.content, "url", None):
                    # We might not have a separate thumbnail for image media currently, or it might just be the url. 
                    # Actually wait, when we upload an image media, we do get a thumb_url but we might not store it in ImageMedia? 
                    # Let's check how ImageMedia is defined. It has url.
                    beta.thumbnail_url = item.content.url
                    return
                elif isinstance(item.content, VideoMedia) and item.content.thumbnail_url:
                    beta.thumbnail_url = item.content.thumbnail_url
                    return
                elif isinstance(item.content, dict):
                    if item.content.get("media_type") == "image" and item.content.get("url"):
                        beta.thumbnail_url = item.content.get("url")
                        return
                    elif item.content.get("media_type") == "video" and item.content.get("thumbnail_url"):
                        beta.thumbnail_url = item.content.get("thumbnail_url")
                        return
        
        # If no image/video is found
        beta.thumbnail_url = ""
