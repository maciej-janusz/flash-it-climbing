from fastapi import HTTPException
from app.models.users import UserDocument
from app.schemas.betadocs import RouteDesc, UpdateText
from .base import BetaDocsBaseService
from app.services.betadocs.core import BetaDocsCoreService

class BetaDocsTextService(BetaDocsBaseService):
    @staticmethod
    async def update_text(beta_id: str, section_id: int, payload: UpdateText, user: UserDocument) -> None:
        beta = await BetaDocsTextService.get_authorized_beta(beta_id, user.id)
        item = BetaDocsTextService.get_section(beta, section_id, RouteDesc)
        
        old_tags = set(BetaDocsCoreService.extract_tags(getattr(item, "description", "")))
        new_tags = set(BetaDocsCoreService.extract_tags(payload.description))
        
        added = list(new_tags - old_tags)
        removed = list(old_tags - new_tags)
        
        item.description = payload.description
        await beta.save()
        
        if added or removed:
            await BetaDocsCoreService.modify_tag_stats(beta.route_id, tags_to_add=added, tags_to_remove=removed)
        return None
