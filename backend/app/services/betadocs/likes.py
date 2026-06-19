from fastapi import HTTPException
from app.models.betadocs import BetaDocument
from app.models.likes import BetaLike
from app.models.users import UserDocument
from beanie import PydanticObjectId
from app.services.utils import validate_id

class BetaDocsLikesService:
    @staticmethod
    async def like_beta(beta_id: str, user: UserDocument) -> None:
        beta_oid = validate_id(beta_id)
        beta = await BetaDocument.get(beta_oid)
        if not beta:
            raise HTTPException(status_code=404, detail="Beta not found")
        
        # Check if already liked
        existing_like = await BetaLike.find_one({"user_id": user.id, "beta_id": beta_oid})
        if existing_like:
            return # already liked
        
        like = BetaLike(user_id=user.id, beta_id=beta_oid)
        await like.insert()
        
        await beta.update({"$inc": {"likes_count": 1}})

    @staticmethod
    async def unlike_beta(beta_id: str, user: UserDocument) -> None:
        beta_oid = validate_id(beta_id)
        beta = await BetaDocument.get(beta_oid)
        if not beta:
            raise HTTPException(status_code=404, detail="Beta not found")
            
        existing_like = await BetaLike.find_one({"user_id": user.id, "beta_id": beta_oid})
        if not existing_like:
            return # already unliked

        await existing_like.delete()
        await beta.update({"$inc": {"likes_count": -1}})

    @staticmethod
    async def get_user_liked_betas(user: UserDocument, page: int = 1, limit: int = 20) -> list[dict]:
        skip = (page - 1) * limit
        likes = await BetaLike.find({"user_id": user.id}).sort("-created_at").skip(skip).limit(limit).to_list()
        
        if not likes:
            return []
            
        beta_ids = [like.beta_id for like in likes]
        betas = await BetaDocument.find({"_id": {"$in": beta_ids}}).to_list()
        
        # We need to map authors for these betas
        result = []
        users_cache = {}
        # Sorting betas to match likes order
        betas_dict = {beta.id: beta for beta in betas}
        
        for like in likes:
            beta = betas_dict.get(like.beta_id)
            if not beta:
                continue
            
            beta_data = beta.model_dump()
            author_id = beta.author_id
            if author_id not in users_cache:
                users_cache[author_id] = await UserDocument.get(author_id)
            
            author = users_cache[author_id]
            if author:
                beta_data["author_name"] = f"{author.first_name} {author.last_name}"
            else:
                beta_data["author_name"] = "Nieznany autor"
            
            # Since these are explicitly from the user's liked list:
            beta_data["is_liked_by_me"] = True
            
            result.append(beta_data)
            
        return result
