from fastapi import HTTPException
from app.models.users import UserDocument
from app.schemas.betadocs import RouteDesc, UpdateText
from .base import BetaDocsBaseService

class BetaDocsTextService(BetaDocsBaseService):
    @staticmethod
    async def update_text(beta_id: str, section_id: int, payload: UpdateText, user: UserDocument) -> None:
        beta = await BetaDocsTextService.get_authorized_beta(beta_id, user.id)
        item = BetaDocsTextService.get_section(beta, section_id, RouteDesc)
        
        item.description = payload.description
        await beta.save()
        return None
