from app.models.users import UserDocument
from app.schemas.topos import TopoDesc, UpdateText
from .base import ToposBaseService

class ToposTextService(ToposBaseService):
    @staticmethod
    async def update_text(topo_id: str, section_index: int, payload: UpdateText, user: UserDocument) -> None:
        topo = await ToposTextService.get_authorized_topo(topo_id, user)
        item = ToposTextService.get_section(topo, section_index, TopoDesc)
        
        item.description = payload.description
        await topo.save()
        return None
