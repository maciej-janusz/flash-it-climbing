from fastapi import HTTPException, UploadFile
from app.models.users import UserDocument
from app.schemas.topos import TopoScheme, SchemeUpdateResponse, TopoLine
from app.services.storage import StorageService
from .base import ToposBaseService

class ToposSchemeService(ToposBaseService):
    @staticmethod
    async def update_scheme_image(topo_id: str, section_index: int, file: UploadFile, user: UserDocument) -> SchemeUpdateResponse:
        topo = await ToposSchemeService.get_authorized_topo(topo_id, user)
        item = ToposSchemeService.get_section(topo, section_index, TopoScheme)

        old_url = item.image_url
        url, thumb_url, width, height = await StorageService.upload_image_and_thumbnail(file, folder="topos")
        
        try:
            item.image_url = url
            item.thumbnail_url = thumb_url
            item.width = width
            item.height = height
            ToposSchemeService.sync_thumbnail(topo)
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
                
        return SchemeUpdateResponse(image_url=url, width=width, height=height)

    @staticmethod
    async def update_scheme_lines(topo_id: str, section_index: int, lines: list[TopoLine], user: UserDocument) -> dict:
        topo = await ToposSchemeService.get_authorized_topo(topo_id, user)
        section = ToposSchemeService.get_section(topo, section_index, TopoScheme)
            
        section.lines = lines
        await topo.save()
        return section.model_dump()

    @staticmethod
    async def update_scheme_line_metadata(topo_id: str, section_index: int, line_id: str, metadata: dict, user: UserDocument) -> None:
        from app.schemas.topos import TopoRouteMetadata
        
        topo = await ToposSchemeService.get_authorized_topo(topo_id, user)
        section = ToposSchemeService.get_section(topo, section_index, TopoScheme)
        
        target_line = None
        for line in section.lines:
            if line.id == line_id:
                target_line = line
                break
                
        if not target_line:
            raise HTTPException(status_code=404, detail="Line not found in this scheme")
            
        target_line.metadata = TopoRouteMetadata(**metadata)
        await topo.save()
        return None
