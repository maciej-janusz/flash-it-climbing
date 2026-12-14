from fastapi import UploadFile
from app.models.users import UserDocument
from app.schemas.topos import TopoMedia, ImageMedia, VideoMedia, MediaImageUpdateResponse, MediaVideoUpdateRequest
from app.services.doc_versioning import ensure_expected_version
from app.services.storage import StorageService
from app.services.streaming import StreamingService
from .base import ToposBaseService


def _owned_image_files(item: TopoMedia) -> tuple:
    """The files in our storage that a media section owns (a video's thumbnail is the
    provider's, not ours)."""
    if isinstance(item.content, ImageMedia):
        return (item.content.url, item.content.thumbnail_url)
    return ()


class ToposMediaService(ToposBaseService):
    @staticmethod
    async def update_media_image(topo_id: str, item_id: str, file: UploadFile, user: UserDocument) -> MediaImageUpdateResponse:
        # Authorize and validate the target before uploading, then re-read the document
        # afterwards: the upload stays outside the read-modify-write window.
        topo = await ToposMediaService.get_authorized_topo(topo_id, user)
        ToposMediaService.get_section(topo, item_id, TopoMedia)
        ensure_expected_version(topo)

        url, thumb_url, width, height = await StorageService.upload_image_and_thumbnail(file, folder="topos")

        try:
            topo = await ToposMediaService.get_authorized_topo(topo_id, user)
            item = ToposMediaService.get_section(topo, item_id, TopoMedia)
            old_files = _owned_image_files(item)
            item.content = ImageMedia(url=url, thumbnail_url=thumb_url, width=width, height=height, alt_text="")
            ToposMediaService.sync_thumbnail(topo)
            await ToposMediaService.commit(topo)
        except Exception:
            await StorageService.delete_files_quietly(url, thumb_url)
            raise

        await StorageService.delete_files_quietly(*old_files)
        return MediaImageUpdateResponse(url=url, width=width, height=height, alt_text="")

    @staticmethod
    async def update_media_video(topo_id: str, item_id: str, payload: MediaVideoUpdateRequest, user: UserDocument) -> None:
        topo = await ToposMediaService.get_authorized_topo(topo_id, user)
        ToposMediaService.get_section(topo, item_id, TopoMedia)
        ensure_expected_version(topo)

        metadata = await StreamingService.extract_video_metadata(payload.video_url)

        topo = await ToposMediaService.get_authorized_topo(topo_id, user)
        item = ToposMediaService.get_section(topo, item_id, TopoMedia)
        old_files = _owned_image_files(item)
        item.content = VideoMedia(
            video_url=metadata["video_url"],
            thumbnail_url=metadata.get("thumbnail_url") or "",
            duration_seconds=metadata.get("duration_seconds", 0)
        )
        ToposMediaService.sync_thumbnail(topo)
        await ToposMediaService.commit(topo)

        await StorageService.delete_files_quietly(*old_files)
        return None
