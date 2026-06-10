from fastapi import HTTPException
from app.models.users import UserDocument
from app.schemas.betadocs import RouteDesc, UpdateText
from .base import BetaDocsBaseService

class BetaDocsTextService(BetaDocsBaseService):
    @staticmethod
    async def update_text(beta_id: str, section_id: int, payload: UpdateText, user: UserDocument) -> None:
        beta = await BetaDocsTextService.get_authorized_beta(beta_id, user.id)
        item = BetaDocsTextService.get_section(beta, section_id, RouteDesc)
        
        text = item.description
        
        for op in payload.ops:
            if op.type == "delete":
                delete_pos = op.pos
                delete_len = op.length
                if delete_pos < 0 or delete_pos > len(text) or delete_len < 0 or delete_pos + delete_len > len(text):
                    raise HTTPException(status_code=400, detail="Delete range out of bounds")
                text = text[:delete_pos] + text[delete_pos + delete_len:]
            elif op.type == "insert":
                insert_pos = op.pos
                if insert_pos == -1:
                    text = text + op.text
                else:
                    if insert_pos < 0 or insert_pos > len(text):
                        raise HTTPException(status_code=400, detail="Insert position out of bounds")
                    text = text[:insert_pos] + op.text + text[insert_pos:]
            
        item.description = text
        await beta.save()
        return None
