from fastapi import UploadFile
from app.models.users import UserDocument
from app.schemas.betadocs import RouteMedia, ImageMedia, VideoMedia, MediaImageUpdateResponse, MediaVideoUpdateRequest
from app.services.doc_versioning import ensure_expected_version
from app.services.storage import StorageService
from app.services.streaming import StreamingService
from .base import BetaDocsBaseService


def _owned_image_files(item: RouteMedia) -> tuple:
    """The files in our storage that a media section owns (a video's thumbnail is the
    provider's, not ours)."""
    if isinstance(item.content, ImageMedia):
        return (item.content.url, item.content.thumbnail_url)
    return ()


class BetaDocsMediaService(BetaDocsBaseService):
    @staticmethod
    async def update_media_image(beta_id: str, item_id: str, file: UploadFile, alt_text: str, user: UserDocument) -> MediaImageUpdateResponse:
        # Authorize and validate the target before uploading, then re-read the document
        # afterwards: the upload stays outside the read-modify-write window.
        beta = await BetaDocsMediaService.get_authorized_beta(beta_id, user)
        BetaDocsMediaService.get_section(beta, item_id, RouteMedia)
        ensure_expected_version(beta)

        url, thumb_url, width, height = await StorageService.upload_image_and_thumbnail(file, folder="media_images")

        try:
            beta = await BetaDocsMediaService.get_authorized_beta(beta_id, user)
            item = BetaDocsMediaService.get_section(beta, item_id, RouteMedia)
            old_files = _owned_image_files(item)
            item.content = ImageMedia(url=url, thumbnail_url=thumb_url, width=width, height=height, alt_text=alt_text)
            BetaDocsMediaService.sync_thumbnail(beta)
            await BetaDocsMediaService.commit(beta)
        except Exception:
            await StorageService.delete_files_quietly(url, thumb_url)
            raise

        await StorageService.delete_files_quietly(*old_files)
        return MediaImageUpdateResponse(url=url, width=width, height=height, alt_text=alt_text)

    @staticmethod
    async def update_media_video(beta_id: str, item_id: str, payload: MediaVideoUpdateRequest, user: UserDocument) -> VideoMedia:
        beta = await BetaDocsMediaService.get_authorized_beta(beta_id, user)
        BetaDocsMediaService.get_section(beta, item_id, RouteMedia)
        ensure_expected_version(beta)

        metadata = await StreamingService.extract_video_metadata(payload.video_url)

        beta = await BetaDocsMediaService.get_authorized_beta(beta_id, user)
        item = BetaDocsMediaService.get_section(beta, item_id, RouteMedia)
        old_files = _owned_image_files(item)
        item.content = VideoMedia(
            video_url=metadata["video_url"],
            thumbnail_url=metadata.get("thumbnail_url") or "",
            duration_seconds=metadata.get("duration_seconds", 0)
        )
        BetaDocsMediaService.sync_thumbnail(beta)
        await BetaDocsMediaService.commit(beta)

        await StorageService.delete_files_quietly(*old_files)
        return item.content
