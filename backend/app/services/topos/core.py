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

class ToposCoreService(ToposBaseService):
    @staticmethod
    async def get_topo(topo_id: str, user: Optional[UserDocument] = None) -> dict:
        topo_id = validate_id(topo_id)
        topo = await TopoDocument.get(topo_id)
        if not topo:
            raise HTTPException(status_code=404, detail="Topo not found")
        
        topo_dict = topo.model_dump()
        author = await UserDocument.get(topo.author_id)
        if author:
            topo_dict["author_name"] = f"{author.first_name} {author.last_name}"
        else:
            topo_dict["author_name"] = "-"
                
        return topo_dict

    @staticmethod
    async def create_topo(topo_info: TopoCreate, user: UserDocument) -> dict:
        try:
            crag = await CragDocument.get(topo_info.crag_id)
        except:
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
                author_id=user.id
            )
            try:
                topo = await topo.insert()
                break
            except DuplicateKeyError:
                counter += 1
                name = f"{base_name} {counter}"
            except Exception:
                raise HTTPException(status_code=400, detail="Invalid fields") 
                
        topo_data = dict(topo)
        topo_data['crag'] = crag.name
        return topo_data

    @staticmethod
    async def update_name(topo_id: str, payload: TopoSetName, user: UserDocument) -> None:
        topo = await ToposCoreService.get_authorized_topo(topo_id, user)
        topo.name = payload.name
        try:
            await topo.save()
        except Exception:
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
        await topo.save()
        return payload.data

    @staticmethod
    async def delete_section(topo_id: str, payload: SectionDelete, user: UserDocument) -> None:
        topo = await ToposCoreService.get_authorized_topo(topo_id, user)

        if len(topo.items) <= payload.order:
            raise HTTPException(status_code=400, detail="Invalid order")
        deleted_item = topo.items.pop(payload.order)

        ToposCoreService.sync_thumbnail(topo)
        await topo.save()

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
        await topo.save()
        return None

    @staticmethod
    async def get_crag_topos(crag_id: str, user: Optional[UserDocument] = None) -> list[dict]:
        try:
            crag_oid = PydanticObjectId(crag_id)
        except Exception:
            raise HTTPException(status_code=400, detail="Invalid crag ID")
        topos = await TopoDocument.find(TopoDocument.crag_id == crag_oid).to_list()
        
        result = []
        users_cache = {}
        for topo in topos:
            topo_dict = topo.model_dump()
            author_id = topo.author_id
            if author_id not in users_cache:
                users_cache[author_id] = await UserDocument.get(author_id)
            
            author = users_cache[author_id]
            if author:
                topo_dict["author_name"] = f"{author.first_name} {author.last_name}"
            else:
                topo_dict["author_name"] = "-"
            
            result.append(topo_dict)
            
        return result
