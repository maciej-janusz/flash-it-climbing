from fastapi import HTTPException, UploadFile
from app.models.users import UserDocument
from app.schemas.topos import TopoScheme, SchemeUpdateResponse, TopoLine
from app.services.storage import StorageService
from .base import ToposBaseService

class ToposSchemeService(ToposBaseService):
    @staticmethod
    async def update_scheme_image(topo_id: str, item_id: str, file: UploadFile, user: UserDocument) -> SchemeUpdateResponse:
        topo = await ToposSchemeService.get_authorized_topo(topo_id, user)
        item = ToposSchemeService.get_section(topo, item_id, TopoScheme)

        old_url = item.image_url
        url, thumb_url, width, height = await StorageService.upload_image_and_thumbnail(file, folder="topos")

        try:
            item.image_url = url
            item.thumbnail_url = thumb_url
            item.width = width
            item.height = height
            ToposSchemeService.sync_thumbnail(topo)
            await ToposSchemeService.commit(topo)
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

        return SchemeUpdateResponse(image_url=url, width=width, height=height)

    @staticmethod
    async def update_scheme_lines(topo_id: str, item_id: str, lines: list[TopoLine], user: UserDocument) -> dict:
        topo = await ToposSchemeService.get_authorized_topo(topo_id, user)
        section = ToposSchemeService.get_section(topo, item_id, TopoScheme)

        ids = [line.id for line in lines]
        if len(ids) != len(set(ids)):
            raise HTTPException(status_code=400, detail="DUPLICATE_LINE_ID")

        section.lines = lines
        await ToposSchemeService.commit(topo)
        return section.model_dump()

    @staticmethod
    async def update_scheme_line_metadata(topo_id: str, item_id: str, line_id: str, metadata: dict, user: UserDocument) -> None:
        from app.schemas.topos import TopoRouteMetadata
        from app.services.tags_aggregator import TagsAggregator

        topo = await ToposSchemeService.get_authorized_topo(topo_id, user)
        section = ToposSchemeService.get_section(topo, item_id, TopoScheme)

        target_line = None
        for line in section.lines:
            if line.id == line_id:
                target_line = line
                break

        if not target_line:
            raise HTTPException(status_code=404, detail="LINE_NOT_FOUND")

        old_tags = set()
        if target_line.metadata:
            old_tags.update(target_line.metadata.formations)
            old_tags.update(target_line.metadata.styles)

        target_line.metadata = TopoRouteMetadata(**metadata)

        if target_line.route_id:
            new_tags = set(target_line.metadata.formations)
            new_tags.update(target_line.metadata.styles)

            added = list(new_tags - old_tags)
            removed = list(old_tags - old_tags.intersection(new_tags))

            if added or removed:
                await TagsAggregator.modify_tag_stats(target_line.route_id, tags_to_add=added, tags_to_remove=removed)

        await ToposSchemeService.commit(topo)
        return None
