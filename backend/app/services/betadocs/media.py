from fastapi import UploadFile, HTTPException
from app.models.users import UserDocument
from app.schemas.betadocs import RouteMedia, ImageMedia, VideoMedia, MediaImageUpdateResponse, MediaVideoUpdateRequest
from app.services.storage import StorageService
from app.services.streaming import StreamingService
from .base import BetaDocsBaseService

class BetaDocsMediaService(BetaDocsBaseService):
    @staticmethod
    async def update_media_image(beta_id: str, section_id: int, file: UploadFile, alt_text: str, user: UserDocument) -> MediaImageUpdateResponse:
        
        beta = await BetaDocsMediaService.get_authorized_beta(beta_id, user)
        item = BetaDocsMediaService.get_section(beta, section_id, RouteMedia)
            
        old_url = None
        if getattr(item.content, "media_type", None) == "image" or isinstance(item.content, dict) and item.content.get("media_type") == "image" or isinstance(item.content, ImageMedia):
            old_url = item.content.url if hasattr(item.content, "url") else item.content.get("url")

        url, thumb_url, width, height = await StorageService.upload_image_and_thumbnail(file, folder="media_images")
        
        try:
            item.content = ImageMedia(url=url, thumbnail_url=thumb_url, width=width, height=height, alt_text=alt_text)
            BetaDocsMediaService.sync_thumbnail(beta)
            await beta.save()
        except Exception as e:
            try:
                await StorageService.delete_file(url)
                await StorageService.delete_file(thumb_url)
            except Exception:
                pass
            raise e
            
        if old_url:
            try:
                await StorageService.delete_file(old_url)
            except Exception:
                pass
                
        return MediaImageUpdateResponse(url=url, width=width, height=height, alt_text=alt_text)

    @staticmethod
    async def update_media_video(beta_id: str, section_id: int, payload: MediaVideoUpdateRequest, user: UserDocument) -> VideoMedia:
        beta = await BetaDocsMediaService.get_authorized_beta(beta_id, user)
        item = BetaDocsMediaService.get_section(beta, section_id, RouteMedia)
            
        old_url = None
        if getattr(item.content, "media_type", None) == "image" or isinstance(item.content, dict) and item.content.get("media_type") == "image" or isinstance(item.content, ImageMedia):
            old_url = item.content.url if hasattr(item.content, "url") else item.content.get("url")

        metadata = await StreamingService.extract_video_metadata(payload.video_url)
        
        item.content = VideoMedia(
            video_url=metadata["video_url"],
            thumbnail_url=metadata.get("thumbnail_url") or "",
            duration_seconds=metadata.get("duration_seconds", 0)
        )
        BetaDocsMediaService.sync_thumbnail(beta)
        await beta.save()
        
        if old_url:
            try:
                await StorageService.delete_file(old_url)
            except Exception:
                pass
                
        return item.content
