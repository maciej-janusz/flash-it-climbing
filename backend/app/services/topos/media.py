from fastapi import UploadFile
from app.models.users import UserDocument
from app.schemas.topos import TopoMedia, ImageMedia, VideoMedia, MediaImageUpdateResponse, MediaVideoUpdateRequest
from app.services.storage import StorageService
from app.services.streaming import StreamingService
from .base import ToposBaseService

class ToposMediaService(ToposBaseService):
    @staticmethod
    async def update_media_image(topo_id: str, section_index: int, file: UploadFile, user: UserDocument) -> MediaImageUpdateResponse:
        topo = await ToposMediaService.get_authorized_topo(topo_id, user)
        item = ToposMediaService.get_section(topo, section_index, TopoMedia)
        
        old_url = None
        if isinstance(item.content, ImageMedia):
            old_url = item.content.url

        url, thumb_url, width, height = await StorageService.upload_image_and_thumbnail(file, folder="topos")
        
        try:
            item.content = ImageMedia(url=url, thumbnail_url=thumb_url, width=width, height=height, alt_text="")
            ToposMediaService.sync_thumbnail(topo)
            await topo.save()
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
                
        return MediaImageUpdateResponse(url=url, width=width, height=height, alt_text="")

    @staticmethod
    async def update_media_video(topo_id: str, section_index: int, payload: MediaVideoUpdateRequest, user: UserDocument) -> None:
        topo = await ToposMediaService.get_authorized_topo(topo_id, user)
        item = ToposMediaService.get_section(topo, section_index, TopoMedia)
        
        old_url = None
        if isinstance(item.content, ImageMedia):
            old_url = item.content.url
            
        metadata = await StreamingService.extract_video_metadata(payload.video_url)
        item.content = VideoMedia(
            video_url=metadata["video_url"],
            thumbnail_url=metadata.get("thumbnail_url") or "",
            duration_seconds=metadata.get("duration_seconds", 0)
        )
        ToposMediaService.sync_thumbnail(topo)
        await topo.save()
        
        if old_url:
            try:
                await StorageService.delete_file(old_url)
            except Exception:
                pass
        return None
