from fastapi import HTTPException
from pymongo.errors import DuplicateKeyError
from typing import Optional
from app.models.topos import TopoDocument
from app.models.routebase import CragDocument
from app.models.users import UserDocument
from app.schemas.topos import TopoCreate, SectionInsert, SectionDelete, SectionReorder, TopoSetName, TopoScheme, TopoMedia, ImageMedia, VideoMedia, TopoItem
from app.services.storage import StorageService
from app.services.utils import validate_id
from beanie import PydanticObjectId
from .base import ToposBaseService
import logging

logger = logging.getLogger(__name__)

class ToposCoreService(ToposBaseService):
    @staticmethod
    async def get_topo(topo_id: str, user: Optional[UserDocument] = None) -> dict:
        topo_id = validate_id(topo_id)
        topo = await TopoDocument.get(topo_id)
        if not topo:
            raise HTTPException(status_code=404, detail="Topo not found")
        
        beta_dict = topo.model_dump()
        if "author_name" not in beta_dict or not beta_dict["author_name"]:
            beta_dict["author_name"] = "-"
            
        beta_dict["is_liked_by_me"] = False
        if user:
            from app.models.likes import TopoLike
            liked = await TopoLike.find_one({"user_id": user.id, "topo_id": topo.id})
            if liked:
                beta_dict["is_liked_by_me"] = True
                
        return beta_dict

    @staticmethod
    async def create_topo(topo_info: TopoCreate, user: UserDocument) -> dict:
        try:
            crag = await CragDocument.get(topo_info.crag_id)
        except Exception as e:
            logger.error(f"Error fetching crag {topo_info.crag_id}: {e}", exc_info=True)
            raise HTTPException(status_code=400, detail="Cannot fetch crag")

        if crag is None:
            raise HTTPException(status_code=400, detail="Crag does not exist")
        
        base_name = f"{crag.name} Topo by {user.first_name} {user.last_name}"
        name = base_name
        counter = 1
        
        while True:
            topo = TopoDocument(
                name=name,
                crag_id=crag.id,
                author_id=user.id,
                author_name=f"{user.first_name} {user.last_name}",
                author_picture=user.picture
            )
            try:
                topo = await topo.insert()
                break
            except DuplicateKeyError:
                counter += 1
                name = f"{base_name} {counter}"
            except Exception as e:
                logger.error(f"Error inserting TopoDocument: {e}", exc_info=True)
                raise HTTPException(status_code=400, detail="Invalid fields") 
                
        topo_data = dict(topo)
        topo_data['crag'] = crag.name
        topo_data['is_liked_by_me'] = False
        return topo_data

    @staticmethod
    async def update_name(topo_id: str, payload: TopoSetName, user: UserDocument) -> None:
        topo = await ToposCoreService.get_authorized_topo(topo_id, user)
        topo.name = payload.name
        try:
            await topo.save()
        except Exception as e:
            logger.error(f"Error saving topo name update: {e}", exc_info=True)
            raise HTTPException(status_code=400, detail="Topo with this name already exists in the crag")
        return None

    @staticmethod
    async def insert_section(topo_id: str, payload: SectionInsert, user: UserDocument) -> TopoItem:
        topo = await ToposCoreService.get_authorized_topo(topo_id, user)

        if isinstance(payload.data, TopoMedia) and isinstance(payload.data.content, VideoMedia):
            from app.services.streaming import StreamingService
            metadata = await StreamingService.extract_video_metadata(payload.data.content.video_url)
            payload.data.content.thumbnail_url = metadata.get("thumbnail_url") or ""
            payload.data.content.duration_seconds = metadata.get("duration_seconds", 0)

        if not payload.data.ref_id:
            prefix = "S" if payload.data.item_type == "scheme" else "T" if payload.data.item_type == "desc" else "M"
            max_num = 0
            for item in topo.items:
                if item.item_type == payload.data.item_type and getattr(item, "ref_id", "").startswith(prefix):
                    try:
                        num = int(item.ref_id[1:])
                        if num > max_num: max_num = num
                    except ValueError:
                        pass
            payload.data.ref_id = f"{prefix}{max_num + 1}"

        if payload.order == -1:
            topo.items.append(payload.data)
        else:
            if len(topo.items) < payload.order:
                raise HTTPException(status_code=400, detail="Invalid order")
            topo.items.insert(payload.order, payload.data)

        ToposCoreService.sync_thumbnail(topo)
        result = await TopoDocument.get_motor_collection().update_one(
            {"_id": topo.id, "version": topo.version},
            {"$set": {"items": [i.model_dump(by_alias=True) for i in topo.items], "thumbnail_url": topo.thumbnail_url}, "$inc": {"version": 1}}
        )
        if result.modified_count == 0:
            raise HTTPException(status_code=409, detail="Document was modified by another user. Please refresh and try again.")
        return payload.data

    @staticmethod
    async def delete_topo(topo_id: str, user: UserDocument) -> None:
        topo = await TopoDocument.get(topo_id)
        if not topo:
            raise HTTPException(status_code=404, detail="Topo not found")
            
        if topo.author_id != user.id and not user.is_superuser:
            raise HTTPException(status_code=403, detail="Not authorized")
            
        urls_to_delete = []
        for item in topo.items:
            if isinstance(item, TopoScheme):
                if item.image_url:
                    urls_to_delete.append(item.image_url)
                if getattr(item, "thumbnail_url", None):
                    urls_to_delete.append(item.thumbnail_url)
            elif isinstance(item, TopoMedia):
                if isinstance(item.content, ImageMedia):
                    if item.content.url:
                        urls_to_delete.append(item.content.url)
                    if getattr(item.content, "thumbnail_url", None):
                        urls_to_delete.append(item.content.thumbnail_url)
                        
        await topo.delete()
        
        try:
            from app.models.likes import TopoLike
            await TopoLike.find({"topo_id": topo.id}).delete()
        except Exception as e:
            logger.error(f"Failed to delete likes for topo {topo_id}: {e}", exc_info=True)
            
        for url in urls_to_delete:
            try:
                await StorageService.delete_file(url)
            except Exception as e:
                logger.error(f"Failed to delete {url}: {e}", exc_info=True)

    @staticmethod
    async def delete_section(topo_id: str, payload: SectionDelete, user: UserDocument) -> None:
        topo = await ToposCoreService.get_authorized_topo(topo_id, user)

        if len(topo.items) <= payload.order:
            raise HTTPException(status_code=400, detail="Invalid order")
        deleted_item = topo.items.pop(payload.order)

        ToposCoreService.sync_thumbnail(topo)
        result = await TopoDocument.get_motor_collection().update_one(
            {"_id": topo.id, "version": topo.version},
            {"$set": {"items": [i.model_dump(by_alias=True) for i in topo.items], "thumbnail_url": topo.thumbnail_url}, "$inc": {"version": 1}}
        )
        if result.modified_count == 0:
            raise HTTPException(status_code=409, detail="Document was modified by another user. Please refresh and try again.")

        if isinstance(deleted_item, TopoScheme):
            if deleted_item.image_url:
                try:
                    await StorageService.delete_file(deleted_item.image_url)
                except Exception:
                    pass
            if getattr(deleted_item, "thumbnail_url", None):
                try:
                    await StorageService.delete_file(deleted_item.thumbnail_url)
                except Exception:
                    pass
        elif isinstance(deleted_item, TopoMedia):
            if isinstance(deleted_item.content, ImageMedia):
                try:
                    await StorageService.delete_file(deleted_item.content.url)
                except Exception:
                    pass
                if getattr(deleted_item.content, "thumbnail_url", None):
                    try:
                        await StorageService.delete_file(deleted_item.content.thumbnail_url)
                    except Exception:
                        pass
        return None

    @staticmethod
    async def reorder_section(topo_id: str, payload: SectionReorder, user: UserDocument) -> None:
        topo = await ToposCoreService.get_authorized_topo(topo_id, user)

        if len(topo.items) <= payload.old_order or len(topo.items) <= payload.new_order:
            raise HTTPException(status_code=400, detail="Invalid order")
        
        item = topo.items.pop(payload.old_order)
        topo.items.insert(payload.new_order, item)

        ToposCoreService.sync_thumbnail(topo)
        result = await TopoDocument.get_motor_collection().update_one(
            {"_id": topo.id, "version": topo.version},
            {"$set": {"items": [i.model_dump(by_alias=True) for i in topo.items], "thumbnail_url": topo.thumbnail_url}, "$inc": {"version": 1}}
        )
        if result.modified_count == 0:
            raise HTTPException(status_code=409, detail="Document was modified by another user. Please refresh and try again.")
        return None

    @staticmethod
    async def get_crag_topos(crag_id: str, user: Optional[UserDocument] = None) -> list[dict]:
        try:
            crag_oid = PydanticObjectId(crag_id)
        except Exception as e:
            logger.error(f"Invalid crag_id '{crag_id}': {e}")
            raise HTTPException(status_code=400, detail="Invalid crag ID")
        topos = await TopoDocument.find(TopoDocument.crag_id == crag_oid).to_list()
        
        liked_topo_ids = set()
        if user and topos:
            from app.models.likes import TopoLike
            topo_ids = [t.id for t in topos]
            likes = await TopoLike.find({"user_id": user.id, "topo_id": {"$in": topo_ids}}).to_list()
            liked_topo_ids = {like.topo_id for like in likes}
        
        result = []
        for topo in topos:
            topo_dict = topo.model_dump()
            if "author_name" not in topo_dict or not topo_dict["author_name"]:
                topo_dict["author_name"] = "-"
            
            topo_dict["is_liked_by_me"] = topo.id in liked_topo_ids
            result.append(topo_dict)
            
        return result

    @staticmethod
    async def get_my_topos(user: UserDocument, page: int = 1, limit: int = 20) -> list[dict]:
        skip = (page - 1) * limit
        topos = await TopoDocument.find(
            TopoDocument.author_id == user.id
        ).sort("-id").skip(skip).limit(limit).to_list()
        
        liked_topo_ids = set()
        if topos:
            from app.models.likes import TopoLike
            topo_ids = [t.id for t in topos]
            likes = await TopoLike.find({"user_id": user.id, "topo_id": {"$in": topo_ids}}).to_list()
            liked_topo_ids = {like.topo_id for like in likes}
        
        result = []
        for topo in topos:
            topo_dict = topo.model_dump()
            topo_dict["is_liked_by_me"] = topo.id in liked_topo_ids
            result.append(topo_dict)
            
        return result

    @staticmethod
    async def get_user_topos(user_id: str, current_user: Optional[UserDocument] = None, page: int = 1, limit: int = 20) -> list[dict]:
        try:
            user_oid = PydanticObjectId(user_id)
        except Exception as e:
            logger.error(f"Invalid user_id '{user_id}': {e}")
            raise HTTPException(status_code=400, detail="Invalid user ID")
            
        skip = (page - 1) * limit
        topos = await TopoDocument.find(
            TopoDocument.author_id == user_oid
        ).sort("-id").skip(skip).limit(limit).to_list()
        
        liked_topo_ids = set()
        if current_user and topos:
            from app.models.likes import TopoLike
            topo_ids = [t.id for t in topos]
            likes = await TopoLike.find({"user_id": current_user.id, "topo_id": {"$in": topo_ids}}).to_list()
            liked_topo_ids = {like.topo_id for like in likes}
        
        result = []
        for topo in topos:
            topo_dict = topo.model_dump()
            topo_dict["is_liked_by_me"] = topo.id in liked_topo_ids
            result.append(topo_dict)
            
        return result
