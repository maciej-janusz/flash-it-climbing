from app.models.users import UserDocument
from app.schemas.betadocs import RouteDesc, UpdateText
from app.services.tags_aggregator import TagsAggregator
from .base import BetaDocsBaseService
from app.services.utils import extract_tags
from collections import Counter

class BetaDocsTextService(BetaDocsBaseService):
    @staticmethod
    async def update_text(beta_id: str, item_id: str, payload: UpdateText, user: UserDocument) -> None:
        beta = await BetaDocsTextService.get_authorized_beta(beta_id, user)
        item = BetaDocsTextService.get_section(beta, item_id, RouteDesc)
        
        old_tags_list = extract_tags(getattr(item, "description", ""))
        new_tags_list = extract_tags(payload.description)
        
        old_counts = Counter(old_tags_list)
        new_counts = Counter(new_tags_list)
        
        added = list((new_counts - old_counts).elements())
        removed = list((old_counts - new_counts).elements())
        
        item.description = payload.description
        await BetaDocsTextService.commit(beta)
        
        if added or removed:
            await TagsAggregator.modify_tag_stats(beta.route_id, tags_to_add=added, tags_to_remove=removed)
            
        return item.model_dump()
