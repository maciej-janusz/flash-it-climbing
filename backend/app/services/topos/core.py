from fastapi import HTTPException
from pymongo.errors import DuplicateKeyError
from typing import Optional
from app.models.topos import TopoDocument
from app.models.routebase import CragDocument
from app.models.users import UserDocument
from app.models.likes import TopoLike
from app.models.comments import TopoComment
from app.schemas.topos import TopoCreate, SectionInsert, SectionDelete, SectionReorder, TopoSetName, TopoScheme, TopoMedia, ImageMedia, VideoMedia, TopoItem
from app.services.storage import StorageService
from app.services.utils import validate_id
from beanie import PydanticObjectId
from app.services.doc_versioning import versioned_update, record_version, ensure_expected_version
from .base import ToposBaseService
import logging
from collections import Counter
from app.services.tags_aggregator import apply_tag_count_diff, topo_lines_tag_counts

logger = logging.getLogger(__name__)

# Documents live in a single Mongo record, so section count has to stay bounded or a
# client can grow one past the 16 MB BSON limit and make the document unreadable.
MAX_SECTIONS_PER_DOCUMENT = 100

class ToposCoreService(ToposBaseService):
    @staticmethod
    async def _liked_topo_ids(user_id: PydanticObjectId, topo_ids: list[PydanticObjectId]) -> set[PydanticObjectId]:
        """Which of these topos the user has liked.

        Goes straight through the motor collection with a projection instead of
        TopoLike.find(...), same trick as the sitemap's _collect_ids — we only need the
        topo_id field, so there's no reason to pay for hydrating full TopoLike documents.
        """
        if not topo_ids:
            return set()
        cursor = TopoLike.get_motor_collection().find(
            {"user_id": user_id, "topo_id": {"$in": topo_ids}},
            {"_id": 0, "topo_id": 1},
        )
        docs = await cursor.to_list(length=len(topo_ids))
        return {doc["topo_id"] for doc in docs}

    @staticmethod
    async def get_topo(topo_id: str, user: Optional[UserDocument] = None) -> dict:
        topo_id = validate_id(topo_id)
        topo = await TopoDocument.get(topo_id)
        if not topo:
            raise HTTPException(status_code=404, detail="TOPO_NOT_FOUND")
        
        beta_dict = topo.model_dump()
        if "author_name" not in beta_dict or not beta_dict["author_name"]:
            beta_dict["author_name"] = "-"
            
        beta_dict["is_liked_by_me"] = False
        if user:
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
            raise HTTPException(status_code=400, detail="CRAG_FETCH_FAILED")

        if crag is None:
            raise HTTPException(status_code=400, detail="CRAG_NOT_FOUND")
        
        base_name = f"{crag.name} Topo by {user.full_name}"
        name = base_name
        counter = 1

        while True:
            topo = TopoDocument(
                name=name,
                crag_id=crag.id,
                author_id=user.id,
                author_name=user.full_name,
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
                raise HTTPException(status_code=400, detail="INVALID_FIELDS") 
                
        topo_data = dict(topo)
        topo_data['crag'] = crag.name
        topo_data['is_liked_by_me'] = False
        return topo_data

    @staticmethod
    async def update_name(topo_id: str, payload: TopoSetName, user: UserDocument) -> None:
        topo = await ToposCoreService.get_authorized_topo(topo_id, user)
        # Only `name` is written: a full-document save() would also write back this
        # request's stale copy of items/likes_count/comments_count, clobbering any
        # like, comment or edit that landed in between.
        try:
            await versioned_update(topo, {"name": payload.name})
        except DuplicateKeyError:
            raise HTTPException(status_code=400, detail="TOPO_NAME_ALREADY_EXISTS")
        topo.name = payload.name
        return None

    @staticmethod
    def _idempotent_insert(topo, existing: TopoItem, new_item: TopoItem) -> TopoItem:
        """The section ids are client-minted UUIDs, so an id that is already present
        means this request is a retry of a create that already landed (its response was
        lost) — answer with what's stored instead of failing, and report the current
        version so the client resyncs. A different section type under the same id is a
        genuine clash."""
        if type(existing) is not type(new_item):
            raise HTTPException(status_code=409, detail="ITEM_ID_CONFLICT")
        record_version(topo.version)
        return existing

    @staticmethod
    async def insert_section(topo_id: str, payload: SectionInsert, user: UserDocument) -> TopoItem:
        topo = await ToposCoreService.get_authorized_topo(topo_id, user)
        # The payload carries only what a client is allowed to choose; everything the
        # server owns — storage URLs, dimensions, video metadata — is filled in here.
        new_item = payload.data.to_item()

        def find_existing():
            return next((i for i in topo.items if getattr(i, "id", None) == new_item.id), None)

        if (
            isinstance(new_item, TopoMedia)
            and isinstance(new_item.content, VideoMedia)
            and find_existing() is None
        ):
            # The outbound metadata lookup runs between the authorization read above
            # and a fresh read below, so it doesn't widen the read-modify-write window.
            ensure_expected_version(topo)
            from app.services.streaming import StreamingService
            metadata = await StreamingService.extract_video_metadata(new_item.content.video_url)
            new_item.content.video_url = metadata["video_url"]
            new_item.content.thumbnail_url = metadata.get("thumbnail_url") or ""
            new_item.content.duration_seconds = metadata.get("duration_seconds", 0)
            topo = await ToposCoreService.get_authorized_topo(topo_id, user)

        existing = find_existing()
        if existing is not None:
            return ToposCoreService._idempotent_insert(topo, existing, new_item)
        if len(topo.items) >= MAX_SECTIONS_PER_DOCUMENT:
            raise HTTPException(status_code=400, detail="MAX_SECTIONS_EXCEEDED")

        if payload.insert_at == -1:
            topo.items.append(new_item)
        else:
            if len(topo.items) < payload.insert_at:
                raise HTTPException(status_code=400, detail="INVALID_ORDER")
            topo.items.insert(payload.insert_at, new_item)

        ToposCoreService.renumber_items(topo)
        ToposCoreService.sync_thumbnail(topo)
        await ToposCoreService.commit(topo)
        return new_item

    @staticmethod
    async def delete_topo(topo_id: str, user: UserDocument) -> None:
        topo = await TopoDocument.get(topo_id)
        if not topo:
            raise HTTPException(status_code=404, detail="TOPO_NOT_FOUND")
            
        if topo.author_id != user.id and not user.is_superuser:
            raise HTTPException(status_code=403, detail="NOT_AUTHORIZED")
            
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
                        
        tag_counts = topo_lines_tag_counts(
            line for item in topo.items if isinstance(item, TopoScheme) for line in item.lines
        )

        await topo.delete()

        try:
            await apply_tag_count_diff(tag_counts, Counter())
        except Exception as e:
            logger.error(f"Failed to update tag stats for deleted topo {topo_id}: {e}", exc_info=True)
        
        try:
            await TopoLike.find({"topo_id": topo.id}).delete()
        except Exception as e:
            logger.error(f"Failed to delete likes for topo {topo_id}: {e}", exc_info=True)

        try:
            await TopoComment.find({"topo_id": topo.id}).delete()
        except Exception as e:
            logger.error(f"Failed to delete comments for topo {topo_id}: {e}", exc_info=True)
            
        for url in urls_to_delete:
            try:
                await StorageService.delete_file(url)
            except Exception as e:
                logger.error(f"Failed to delete {url}: {e}", exc_info=True)

    @staticmethod
    async def delete_section(topo_id: str, payload: SectionDelete, user: UserDocument) -> None:
        topo = await ToposCoreService.get_authorized_topo(topo_id, user)

        index = next((i for i, item in enumerate(topo.items) if item.id == payload.item_id), None)
        if index is None:
            # DELETE is idempotent: a section that's already gone is most likely a retry
            # of a delete that landed but whose response was lost. Report the current
            # version so the client resyncs, and succeed.
            record_version(topo.version)
            return None
        deleted_item = topo.items.pop(index)

        ToposCoreService.renumber_items(topo)
        ToposCoreService.sync_thumbnail(topo)
        await ToposCoreService.commit(topo)

        if isinstance(deleted_item, TopoScheme):
            await apply_tag_count_diff(topo_lines_tag_counts(deleted_item.lines), Counter())
            await StorageService.delete_files_quietly(deleted_item.image_url, deleted_item.thumbnail_url)
        elif isinstance(deleted_item, TopoMedia) and isinstance(deleted_item.content, ImageMedia):
            await StorageService.delete_files_quietly(deleted_item.content.url, deleted_item.content.thumbnail_url)
        return None

    @staticmethod
    async def reorder_section(topo_id: str, payload: SectionReorder, user: UserDocument) -> None:
        topo = await ToposCoreService.get_authorized_topo(topo_id, user)

        current_ids = {item.id for item in topo.items}
        if set(payload.ordered_ids) != current_ids or len(payload.ordered_ids) != len(topo.items):
            raise HTTPException(status_code=400, detail="INVALID_ORDER")

        items_by_id = {item.id: item for item in topo.items}
        topo.items = [items_by_id[item_id] for item_id in payload.ordered_ids]

        ToposCoreService.renumber_items(topo)
        ToposCoreService.sync_thumbnail(topo)
        await ToposCoreService.commit(topo)
        return None

    @staticmethod
    async def get_crag_topos(
        crag_id: str, user: Optional[UserDocument] = None, page: int = 1, limit: int = 20
    ) -> list[dict]:
        try:
            crag_oid = PydanticObjectId(crag_id)
        except Exception as e:
            logger.error(f"Invalid crag_id '{crag_id}': {e}")
            raise HTTPException(status_code=400, detail="INVALID_ID")

        skip = (page - 1) * limit
        topos = await (
            TopoDocument.find(TopoDocument.crag_id == crag_oid)
            .skip(skip)
            .limit(limit)
            .to_list()
        )
        
        liked_topo_ids = set()
        if user and topos:
            liked_topo_ids = await ToposCoreService._liked_topo_ids(user.id, [t.id for t in topos])
        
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
            liked_topo_ids = await ToposCoreService._liked_topo_ids(user.id, [t.id for t in topos])
        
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
            raise HTTPException(status_code=400, detail="INVALID_ID")
            
        skip = (page - 1) * limit
        topos = await TopoDocument.find(
            TopoDocument.author_id == user_oid
        ).sort("-id").skip(skip).limit(limit).to_list()
        
        liked_topo_ids = set()
        if current_user and topos:
            liked_topo_ids = await ToposCoreService._liked_topo_ids(current_user.id, [t.id for t in topos])
        
        result = []
        for topo in topos:
            topo_dict = topo.model_dump()
            topo_dict["is_liked_by_me"] = topo.id in liked_topo_ids
            result.append(topo_dict)
            
        return result
