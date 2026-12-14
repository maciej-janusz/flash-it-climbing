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
from app.services.doc_versioning import versioned_update, record_version, ensure_expected_version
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
            raise HTTPException(status_code=404, detail="BETA_NOT_FOUND")
        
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
            raise HTTPException(status_code=400, detail="ROUTE_FETCH_FAILED")

        if route is None:
            raise HTTPException(status_code=400, detail="ROUTE_NOT_FOUND")
        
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
                raise HTTPException(status_code=400, detail="INVALID_FIELDS") 
                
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

        # The document itself is gone at this point; everything below is cleanup of what
        # hung off it. Each step is logged on failure rather than aborting the rest, so
        # one hiccup doesn't leave the remaining data orphaned too.
        try:
            await BetaLike.find({"beta_id": beta.id}).delete()
        except Exception as e:
            logger.error(f"Failed to delete likes for beta {beta_id}: {e}", exc_info=True)
        try:
            await BetaComment.find({"beta_id": beta.id}).delete()
        except Exception as e:
            logger.error(f"Failed to delete comments for beta {beta_id}: {e}", exc_info=True)

        await StorageService.delete_files_quietly(*urls_to_delete)

        if tags_to_remove:
            try:
                await TagsAggregator.modify_tag_stats(beta.route_id, tags_to_remove=tags_to_remove)
            except Exception as e:
                logger.error(f"Failed to update tag stats for deleted beta {beta_id}: {e}", exc_info=True)
        return None

    @staticmethod
    async def update_name(beta_id: str, payload: BetaSetName, user: UserDocument) -> None:
        beta = await BetaDocsCoreService.get_authorized_beta(beta_id, user)
        # Only `name` is written: a full-document save() would also write back this
        # request's stale copy of items/likes_count/comments_count, clobbering any
        # like, comment or edit that landed in between.
        try:
            await versioned_update(beta, {"name": payload.name})
        except DuplicateKeyError:
            raise HTTPException(status_code=400, detail="BETA_NAME_ALREADY_EXISTS")
        beta.name = payload.name
        return None

    @staticmethod
    def _idempotent_insert(beta, existing: BetaItem, new_item: BetaItem) -> BetaItem:
        """The section ids are client-minted UUIDs, so an id that is already present
        means this request is a retry of a create that already landed (its response was
        lost) — answer with what's stored instead of failing, and report the current
        version so the client resyncs. A different section type under the same id is a
        genuine clash."""
        if type(existing) is not type(new_item):
            raise HTTPException(status_code=409, detail="ITEM_ID_CONFLICT")
        record_version(beta.version)
        return existing

    @staticmethod
    async def insert_section(beta_id: str, payload: SectionInsert, user: UserDocument) -> BetaItem:
        beta = await BetaDocsCoreService.get_authorized_beta(beta_id, user)
        new_item = payload.data.to_item()

        def find_existing():
            return next((i for i in beta.items if getattr(i, "id", None) == new_item.id), None)

        if (
            isinstance(new_item, RouteMedia)
            and isinstance(new_item.content, VideoMedia)
            and find_existing() is None
        ):
            # The outbound metadata lookup runs between the authorization read above
            # and a fresh read below, so it doesn't widen the read-modify-write window.
            ensure_expected_version(beta)
            from app.services.streaming import StreamingService
            metadata = await StreamingService.extract_video_metadata(new_item.content.video_url)
            new_item.content.video_url = metadata["video_url"]
            new_item.content.thumbnail_url = metadata.get("thumbnail_url") or ""
            new_item.content.duration_seconds = metadata.get("duration_seconds", 0)
            beta = await BetaDocsCoreService.get_authorized_beta(beta_id, user)

        existing = find_existing()
        if existing is not None:
            return BetaDocsCoreService._idempotent_insert(beta, existing, new_item)
        if len(beta.items) >= MAX_SECTIONS_PER_DOCUMENT:
            raise HTTPException(status_code=400, detail="MAX_SECTIONS_EXCEEDED")

        if payload.insert_at == -1:
            beta.items.append(new_item)
        else:
            if len(beta.items) < payload.insert_at:
                raise HTTPException(status_code=400, detail="INVALID_ORDER")
            beta.items.insert(payload.insert_at, new_item)

        BetaDocsCoreService.renumber_items(beta)
        BetaDocsCoreService.sync_thumbnail(beta)
        await BetaDocsCoreService.commit(beta)

        if new_item.item_type == "desc" and getattr(new_item, "description", None):
            tags_to_add = list(extract_tags(new_item.description))
            if tags_to_add:
                await TagsAggregator.modify_tag_stats(beta.route_id, tags_to_add=tags_to_add)

        return new_item

    @staticmethod
    async def delete_section(beta_id: str, payload: SectionDelete, user: UserDocument) -> None:
        beta = await BetaDocsCoreService.get_authorized_beta(beta_id, user)

        index = next((i for i, item in enumerate(beta.items) if item.id == payload.item_id), None)
        if index is None:
            # DELETE is idempotent: a section that's already gone is most likely a retry
            # of a delete that landed but whose response was lost. Report the current
            # version so the client resyncs, and succeed.
            record_version(beta.version)
            return None
        deleted_item = beta.items.pop(index)

        BetaDocsCoreService.renumber_items(beta)
        BetaDocsCoreService.sync_thumbnail(beta)
        await BetaDocsCoreService.commit(beta)

        if isinstance(deleted_item, RouteScheme):
            await StorageService.delete_files_quietly(
                deleted_item.image_url, deleted_item.thumbnail_url, deleted_item.canvas_url
            )
        elif isinstance(deleted_item, RouteMedia):
            if isinstance(deleted_item.content, ImageMedia):
                await StorageService.delete_files_quietly(
                    deleted_item.content.url, deleted_item.content.thumbnail_url
                )
        elif deleted_item.item_type == "desc" and getattr(deleted_item, "description", None):
            tags_to_remove = list(extract_tags(deleted_item.description))
            if tags_to_remove:
                await TagsAggregator.modify_tag_stats(beta.route_id, tags_to_remove=tags_to_remove)
        return None

    @staticmethod
    async def reorder_section(beta_id: str, payload: SectionReorder, user: UserDocument) -> None:
        beta = await BetaDocsCoreService.get_authorized_beta(beta_id, user)

        current_ids = {item.id for item in beta.items}
        if set(payload.ordered_ids) != current_ids or len(payload.ordered_ids) != len(beta.items):
            raise HTTPException(status_code=400, detail="INVALID_ORDER")

        items_by_id = {item.id: item for item in beta.items}
        beta.items = [items_by_id[item_id] for item_id in payload.ordered_ids]

        BetaDocsCoreService.renumber_items(beta)
        BetaDocsCoreService.sync_thumbnail(beta)
        await BetaDocsCoreService.commit(beta)
        return None

    @staticmethod
    async def get_route_betas(route_id: str, user: Optional[UserDocument] = None, page: int = 1, limit: int = 20) -> list[dict]:
        try:
            route_oid = PydanticObjectId(route_id)
        except Exception as e:
            logger.error(f"Invalid route_id '{route_id}': {e}")
            raise HTTPException(status_code=400, detail="INVALID_ID")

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
            raise HTTPException(status_code=400, detail="INVALID_ID")
            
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
