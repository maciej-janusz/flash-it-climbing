from fastapi import HTTPException
from app.models.topos import TopoDocument
from app.models.likes import TopoLike
from app.models.users import UserDocument
from beanie import PydanticObjectId
from app.services.utils import validate_id

class ToposLikesService:
    @staticmethod
    async def like_topo(topo_id: str, user: UserDocument) -> None:
        topo_oid = validate_id(topo_id)
        topo = await TopoDocument.get(topo_oid)
        if not topo:
            raise HTTPException(status_code=404, detail="Topo not found")
        
        # Check if already liked
        existing_like = await TopoLike.find_one({"user_id": user.id, "topo_id": topo_oid})
        if existing_like:
            return # already liked
        
        like = TopoLike(user_id=user.id, topo_id=topo_oid)
        await like.insert()
        
        await topo.update({"$inc": {"likes_count": 1}})

    @staticmethod
    async def unlike_topo(topo_id: str, user: UserDocument) -> None:
        topo_oid = validate_id(topo_id)
        topo = await TopoDocument.get(topo_oid)
        if not topo:
            raise HTTPException(status_code=404, detail="Topo not found")
            
        existing_like = await TopoLike.find_one({"user_id": user.id, "topo_id": topo_oid})
        if not existing_like:
            return # already unliked

        await existing_like.delete()
        await topo.update({"$inc": {"likes_count": -1}})

    @staticmethod
    async def get_user_liked_topos(user: UserDocument, page: int = 1, limit: int = 20) -> list[dict]:
        skip = (page - 1) * limit
        likes = await TopoLike.find({"user_id": user.id}).sort("-created_at").skip(skip).limit(limit).to_list()
        
        if not likes:
            return []
            
        topo_ids = [like.topo_id for like in likes]
        topos = await TopoDocument.find({"_id": {"$in": topo_ids}}).to_list()
        
        # We need to map authors for these topos
        result = []
        users_cache = {}
        # Sorting topos to match likes order
        topos_dict = {topo.id: topo for topo in topos}
        
        for like in likes:
            topo = topos_dict.get(like.topo_id)
            if not topo:
                continue
            
            topo_data = topo.model_dump()
            author_id = topo.author_id
            if author_id not in users_cache:
                users_cache[author_id] = await UserDocument.get(author_id)
            
            author = users_cache[author_id]
            if author:
                topo_data["author_name"] = f"{author.first_name} {author.last_name}"
            else:
                topo_data["author_name"] = "-"
            
            # Since these are explicitly from the user's liked list:
            topo_data["is_liked_by_me"] = True
            
            result.append(topo_data)
            
        return result
