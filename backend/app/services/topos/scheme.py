from fastapi import HTTPException, UploadFile
from app.models.users import UserDocument
from app.schemas.topos import TopoScheme, SchemeUpdateResponse, TopoLine, TopoRouteMetadata
from app.services.tags_aggregator import apply_tag_count_diff, topo_lines_tag_counts
from app.services.storage import StorageService
from app.services.doc_versioning import ensure_expected_version
from .base import ToposBaseService

class ToposSchemeService(ToposBaseService):
    @staticmethod
    async def update_scheme_image(topo_id: str, item_id: str, file: UploadFile, user: UserDocument) -> SchemeUpdateResponse:
        # Authorize and validate the target before uploading, then re-read the document
        # afterwards: the upload stays outside the read-modify-write window.
        topo = await ToposSchemeService.get_authorized_topo(topo_id, user)
        ToposSchemeService.get_section(topo, item_id, TopoScheme)
        ensure_expected_version(topo)

        url, thumb_url, width, height = await StorageService.upload_image_and_thumbnail(file, folder="topos")

        try:
            topo = await ToposSchemeService.get_authorized_topo(topo_id, user)
            item = ToposSchemeService.get_section(topo, item_id, TopoScheme)
            old_files = (item.image_url, item.thumbnail_url)
            item.image_url = url
            item.thumbnail_url = thumb_url
            item.width = width
            item.height = height
            ToposSchemeService.sync_thumbnail(topo)
            await ToposSchemeService.commit(topo)
        except Exception:
            await StorageService.delete_files_quietly(url, thumb_url)
            raise

        await StorageService.delete_files_quietly(*old_files)
        return SchemeUpdateResponse(image_url=url, width=width, height=height)

    @staticmethod
    async def update_scheme_lines(topo_id: str, item_id: str, lines: list[TopoLine], user: UserDocument) -> dict:
        topo = await ToposSchemeService.get_authorized_topo(topo_id, user)
        section = ToposSchemeService.get_section(topo, item_id, TopoScheme)

        ids = [line.id for line in lines]
        if len(ids) != len(set(ids)):
            raise HTTPException(status_code=400, detail="DUPLICATE_LINE_ID")

        # Replacing the lines can drop a tagged line or move it to another route, so
        # the route tag stats follow the whole before/after difference.
        old_counts = topo_lines_tag_counts(section.lines)
        section.lines = lines
        await ToposSchemeService.commit(topo)
        await apply_tag_count_diff(old_counts, topo_lines_tag_counts(lines))
        return section.model_dump()

    @staticmethod
    async def update_scheme_line_metadata(topo_id: str, item_id: str, line_id: str, metadata: dict, user: UserDocument) -> None:
        topo = await ToposSchemeService.get_authorized_topo(topo_id, user)
        section = ToposSchemeService.get_section(topo, item_id, TopoScheme)

        target_line = next((line for line in section.lines if line.id == line_id), None)
        if not target_line:
            raise HTTPException(status_code=404, detail="LINE_NOT_FOUND")

        old_counts = topo_lines_tag_counts([target_line])
        target_line.metadata = TopoRouteMetadata(**metadata)
        await ToposSchemeService.commit(topo)
        # Only once the change is stored: a rejected (409) write must not move the stats.
        await apply_tag_count_diff(old_counts, topo_lines_tag_counts([target_line]))
        return None
