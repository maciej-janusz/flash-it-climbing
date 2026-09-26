from app.models.users import UserDocument
from app.schemas.topos import TopoDesc, UpdateText
from .base import ToposBaseService

class ToposTextService(ToposBaseService):
    @staticmethod
    async def update_text(topo_id: str, item_id: str, payload: UpdateText, user: UserDocument) -> None:
        topo = await ToposTextService.get_authorized_topo(topo_id, user)
        item = ToposTextService.get_section(topo, item_id, TopoDesc)

        item.description = payload.description
        await ToposTextService.commit(topo)
        return None
