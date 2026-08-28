from fastapi import HTTPException
from pymongo.errors import DuplicateKeyError
from typing import Optional
from app.models.betadocs import BetaDocument
from app.models.routebase import RouteDocument, CragDocument
from app.models.users import UserDocument
from app.models.likes import BetaLike
from app.models.comments import BetaComment
from app.schemas.betadocs import BetaCreate, SectionInsert, SectionDelete, SectionReorder, BetaSetName, RouteScheme, RouteMedia, ImageMedia, VideoMedia, BetaItem
from app.services.storage import StorageService
from app.services.utils import validate_id, extract_tags
from app.services.tags_aggregator import TagsAggregator
from .base import BetaDocsBaseService
from beanie import PydanticObjectId
import logging

logger = logging.getLogger(__name__)

# Documents live in a single Mongo record, so section count has to stay bounded or a
# client can grow one past the 16 MB BSON limit and make the document unreadable.
MAX_SECTIONS_PER_DOCUMENT = 100

class BetaDocsCoreService(BetaDocsBaseService):
    @staticmethod
    async def _liked_beta_ids(user_id: PydanticObjectId, beta_ids: list[PydanticObjectId]) -> set[PydanticObjectId]:
        """Which of these betas the user has liked.

        Goes straight through the motor collection with a projection instead of
        BetaLike.find(...), same trick as the sitemap's _collect_ids — we only need the
        beta_id field, so there's no reason to pay for hydrating full BetaLike documents.
        """
        if not beta_ids:
            return set()
        cursor = BetaLike.get_motor_collection().find(
            {"user_id": user_id, "beta_id": {"$in": beta_ids}},
            {"_id": 0, "beta_id": 1},
        )
        docs = await cursor.to_list(length=len(beta_ids))
        return {doc["beta_id"] for doc in docs}

    @staticmethod
    async def get_beta(beta_id: str, user: Optional[UserDocument] = None) -> dict:
        beta_id = validate_id(beta_id)
        beta = await BetaDocument.get(beta_id)
        if not beta:
            raise HTTPException(status_code=404, detail="Beta not found")
        
        beta_dict = beta.model_dump()
        if "author_name" not in beta_dict or not beta_dict["author_name"]:
            beta_dict["author_name"] = "-"
            
        beta_dict["is_liked_by_me"] = False
        if user:
            liked = await BetaLike.find_one({"user_id": user.id, "beta_id": beta.id})
            if liked:
                beta_dict["is_liked_by_me"] = True
                
        return beta_dict

    @staticmethod
    async def create_beta(beta_info: BetaCreate, user: UserDocument) -> dict:
        try:
            route = await RouteDocument.get(beta_info.route_id)
        except Exception as e:
            logger.error(f"Error fetching route {beta_info.route_id}: {e}", exc_info=True)
            raise HTTPException(status_code=400, detail="Cannot fetch route")

        if route is None:
            raise HTTPException(status_code=400, detail="Route does not exist")
        
        base_name = f"{route.name} {route.grade} by {user.full_name}"
        name = base_name
        counter = 1

        while True:
            beta = BetaDocument(
                name=name,
                route_id=route.id,
                author_id=user.id,
                author_name=user.full_name,
                author_picture=user.picture
            )
            try:
                beta = await beta.insert()
                break
            except DuplicateKeyError:
                counter += 1
                name = f"{base_name} {counter}"
            except Exception as e:
                logger.error(f"Error inserting BetaDocument: {e}", exc_info=True)
                raise HTTPException(status_code=400, detail="Invalid fields") 
                
        await route.update({"$inc": {"beta_cnt": 1}})
        
        crag = await CragDocument.get(route.crag_id)
        if crag:
            await crag.update({"$inc": {"beta_cnt": 1}})

        beta_data = dict(beta)
        beta_data['route'] = route.name
        beta_data["is_liked_by_me"] = False
        return beta_data

    @staticmethod
    async def delete_beta(beta_id: str, user: UserDocument) -> None:
        beta = await BetaDocsCoreService.get_authorized_beta(beta_id, user)
        
        tags_to_remove = []
        urls_to_delete = []
        for item in beta.items:
            if item.item_type == "desc" and getattr(item, "description", None):
                tags_to_remove.extend(list(extract_tags(item.description)))
            elif isinstance(item, RouteScheme):
                if item.image_url:
                    urls_to_delete.append(item.image_url)
                if getattr(item, "thumbnail_url", None):
                    urls_to_delete.append(item.thumbnail_url)
                if item.canvas_url:
                    urls_to_delete.append(item.canvas_url)
            elif isinstance(item, RouteMedia):
                if isinstance(item.content, ImageMedia):
                    urls_to_delete.append(item.content.url)
                    if getattr(item.content, "thumbnail_url", None):
                        urls_to_delete.append(item.content.thumbnail_url)

        await beta.delete()
        
        route = await RouteDocument.get(beta.route_id)
        if route:
            await route.update({"$inc": {"beta_cnt": -1}})
            crag = await CragDocument.get(route.crag_id)
            if crag:
                await crag.update({"$inc": {"beta_cnt": -1}})

        await BetaLike.find({"beta_id": beta.id}).delete()
        await BetaComment.find({"beta_id": beta.id}).delete()

        for url in urls_to_delete:
            try:
                await StorageService.delete_file(url)
            except Exception:
                pass
        
        if tags_to_remove:
            await TagsAggregator.modify_tag_stats(beta.route_id, tags_to_remove=tags_to_remove)
        return None

    @staticmethod
    async def update_name(beta_id: str, payload: BetaSetName, user: UserDocument) -> None:
        beta = await BetaDocsCoreService.get_authorized_beta(beta_id, user)
        beta.name = payload.name
        try:
            await beta.save()
        except Exception as e:
            logger.error(f"Error saving beta name update: {e}", exc_info=True)
            raise HTTPException(status_code=400, detail="Beta with this name already exists in the route")
        return None

    @staticmethod
    async def insert_section(beta_id: str, payload: SectionInsert, user: UserDocument) -> BetaItem:
        beta = await BetaDocsCoreService.get_authorized_beta(beta_id, user)

        if len(beta.items) >= MAX_SECTIONS_PER_DOCUMENT:
            raise HTTPException(
                status_code=400,
                detail=f"A beta cannot have more than {MAX_SECTIONS_PER_DOCUMENT} sections",
            )

        new_item = payload.data.to_item()

        if isinstance(new_item, RouteMedia) and isinstance(new_item.content, VideoMedia):
            from app.services.streaming import StreamingService
            metadata = await StreamingService.extract_video_metadata(new_item.content.video_url)
            new_item.content.thumbnail_url = metadata.get("thumbnail_url") or ""
            new_item.content.duration_seconds = metadata.get("duration_seconds", 0)

        # Generate ref_id
        if not new_item.ref_id:
            prefix = "S" if new_item.item_type == "scheme" else "T" if new_item.item_type == "desc" else "M"
            max_num = 0
            for item in beta.items:
                if item.item_type == new_item.item_type and getattr(item, "ref_id", "").startswith(prefix):
                    try:
                        num = int(item.ref_id[1:])
                        if num > max_num: max_num = num
                    except ValueError:
                        pass
            new_item.ref_id = f"{prefix}{max_num + 1}"

        if payload.order == -1:
            beta.items.append(new_item)
        else:
            if len(beta.items) < payload.order:
                raise HTTPException(status_code=400, detail="Invalid order")
            beta.items.insert(payload.order, new_item)

        BetaDocsCoreService.sync_thumbnail(beta)
        result = await BetaDocument.get_motor_collection().update_one(
            {"_id": beta.id, "version": beta.version},
            {"$set": {"items": [i.model_dump(by_alias=True) for i in beta.items], "thumbnail_url": beta.thumbnail_url}, "$inc": {"version": 1}}
        )
        if result.modified_count == 0:
            raise HTTPException(status_code=409, detail="Document was modified by another user. Please refresh and try again.")
        
        if new_item.item_type == "desc" and getattr(new_item, "description", None):
            tags_to_add = list(extract_tags(new_item.description))
            if tags_to_add:
                await TagsAggregator.modify_tag_stats(beta.route_id, tags_to_add=tags_to_add)
                
        return new_item

    @staticmethod
    async def delete_section(beta_id: str, payload: SectionDelete, user: UserDocument) -> None:
        beta = await BetaDocsCoreService.get_authorized_beta(beta_id, user)

        if len(beta.items) <= payload.order:
            raise HTTPException(status_code=400, detail="Invalid order")
        deleted_item = beta.items.pop(payload.order)

        BetaDocsCoreService.sync_thumbnail(beta)
        result = await BetaDocument.get_motor_collection().update_one(
            {"_id": beta.id, "version": beta.version},
            {"$set": {"items": [i.model_dump(by_alias=True) for i in beta.items], "thumbnail_url": beta.thumbnail_url}, "$inc": {"version": 1}}
        )
        if result.modified_count == 0:
            raise HTTPException(status_code=409, detail="Document was modified by another user. Please refresh and try again.")

        if isinstance(deleted_item, RouteScheme):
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
            if deleted_item.canvas_url:
                try:
                    await StorageService.delete_file(deleted_item.canvas_url)
                except Exception:
                    pass
        elif isinstance(deleted_item, RouteMedia):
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
        elif deleted_item.item_type == "desc" and getattr(deleted_item, "description", None):
            tags_to_remove = list(extract_tags(deleted_item.description))
            if tags_to_remove:
                await TagsAggregator.modify_tag_stats(beta.route_id, tags_to_remove=tags_to_remove)
        return None

    @staticmethod
    async def reorder_section(beta_id: str, payload: SectionReorder, user: UserDocument) -> None:
        beta = await BetaDocsCoreService.get_authorized_beta(beta_id, user)

        if len(beta.items) <= payload.old_order or len(beta.items) <= payload.new_order:
            raise HTTPException(status_code=400, detail="Invalid order")
        
        item = beta.items.pop(payload.old_order)
        beta.items.insert(payload.new_order, item)

        BetaDocsCoreService.sync_thumbnail(beta)
        result = await BetaDocument.get_motor_collection().update_one(
            {"_id": beta.id, "version": beta.version},
            {"$set": {"items": [i.model_dump(by_alias=True) for i in beta.items], "thumbnail_url": beta.thumbnail_url}, "$inc": {"version": 1}}
        )
        if result.modified_count == 0:
            raise HTTPException(status_code=409, detail="Document was modified by another user. Please refresh and try again.")
        return None

    @staticmethod
    async def get_route_betas(route_id: str, user: Optional[UserDocument] = None, page: int = 1, limit: int = 20) -> list[dict]:
        try:
            route_oid = PydanticObjectId(route_id)
        except Exception as e:
            logger.error(f"Invalid route_id '{route_id}': {e}")
            raise HTTPException(status_code=400, detail="Invalid route ID")

        skip = (page - 1) * limit
        betas = await (
            BetaDocument.find(BetaDocument.route_id == route_oid)
            .skip(skip)
            .limit(limit)
            .to_list()
        )
        
        # Prefetch liked betas for this user
        liked_beta_ids = set()
        if user and betas:
            liked_beta_ids = await BetaDocsCoreService._liked_beta_ids(user.id, [b.id for b in betas])
        
        result = []
        for beta in betas:
            beta_dict = beta.model_dump()
            if "author_name" not in beta_dict or not beta_dict["author_name"]:
                beta_dict["author_name"] = "-"
            
            beta_dict["is_liked_by_me"] = beta.id in liked_beta_ids
            result.append(beta_dict)
            
        return result

    @staticmethod
    async def get_my_betas(user: UserDocument, page: int = 1, limit: int = 20) -> list[dict]:
        skip = (page - 1) * limit
        betas = await BetaDocument.find(
            BetaDocument.author_id == user.id
        ).sort("-id").skip(skip).limit(limit).to_list()
        
        liked_beta_ids = set()
        if betas:
            liked_beta_ids = await BetaDocsCoreService._liked_beta_ids(user.id, [b.id for b in betas])
        
        result = []
        for beta in betas:
            beta_dict = beta.model_dump()
            beta_dict["is_liked_by_me"] = beta.id in liked_beta_ids
            result.append(beta_dict)
            
        return result

    @staticmethod
    async def get_user_betas(user_id: str, current_user: Optional[UserDocument] = None, page: int = 1, limit: int = 20) -> list[dict]:
        try:
            user_oid = PydanticObjectId(user_id)
        except Exception as e:
            logger.error(f"Invalid user_id '{user_id}': {e}")
            raise HTTPException(status_code=400, detail="Invalid user ID")
            
        skip = (page - 1) * limit
        betas = await BetaDocument.find(
            BetaDocument.author_id == user_oid
        ).sort("-id").skip(skip).limit(limit).to_list()
        
        liked_beta_ids = set()
        if current_user and betas:
            liked_beta_ids = await BetaDocsCoreService._liked_beta_ids(current_user.id, [b.id for b in betas])
        
        result = []
        for beta in betas:
            beta_dict = beta.model_dump()
            beta_dict["is_liked_by_me"] = beta.id in liked_beta_ids
            result.append(beta_dict)
            
        return result
