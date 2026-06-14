from fastapi import HTTPException
from pymongo.errors import DuplicateKeyError
from app.models.betadocs import BetaDocument
from app.models.routebase import RouteDocument
from app.models.users import UserDocument
from app.schemas.betadocs import BetaCreate, SectionInsert, SectionDelete, SectionReorder, BetaSetName, RouteScheme, RouteMedia, ImageMedia, VideoMedia, BetaItem
from app.services.storage import StorageService
from app.services.utils import validate_id
from .base import BetaDocsBaseService

class BetaDocsCoreService(BetaDocsBaseService):
    @staticmethod
    async def get_beta(beta_id: str) -> BetaDocument:
        beta_id = validate_id(beta_id)
        beta = await BetaDocument.get(beta_id)
        if not beta:
            raise HTTPException(status_code=404, detail="Beta not found")
        return beta

    @staticmethod
    async def create_beta(beta_info: BetaCreate, user: UserDocument) -> dict:
        try:
            route = await RouteDocument.get(beta_info.route_id)
        except:
            raise HTTPException(status_code=400, detail="Cannot fetch route")

        if route is None:
            raise HTTPException(status_code=400, detail="Route does not exist")
        
        beta = BetaDocument(
            name= beta_info.name,
            route_id= route.id,
            author_id= user.id
        )

        try:
            beta = await beta.insert()
        except DuplicateKeyError:
            raise HTTPException(status_code=400, detail="Beta with this name already exists in the route")
        except Exception:
            raise HTTPException(status_code=400, detail="Invalid fields") 
        beta_data = dict(beta)
        beta_data['route'] = route.name
        return beta_data

    @staticmethod
    async def delete_beta(beta_id: str, user: UserDocument) -> None:
        beta = await BetaDocsCoreService.get_authorized_beta(beta_id, user.id)
        
        urls_to_delete = []
        for item in beta.items:
            if isinstance(item, RouteScheme):
                if item.image_url:
                    urls_to_delete.append(item.image_url)
                if item.canvas_url:
                    urls_to_delete.append(item.canvas_url)
            elif isinstance(item, RouteMedia):
                if isinstance(item.content, ImageMedia):
                    urls_to_delete.append(item.content.url)

        await beta.delete()

        for url in urls_to_delete:
            try:
                await StorageService.delete_file(url)
            except Exception:
                pass
        return None

    @staticmethod
    async def update_name(beta_id: str, payload: BetaSetName, user: UserDocument) -> None:
        beta = await BetaDocsCoreService.get_authorized_beta(beta_id, user.id)
        beta.name = payload.name
        try:
            await beta.save()
        except Exception:
            raise HTTPException(status_code=400, detail="Beta with this name already exists in the route")
        return None

    @staticmethod
    async def insert_section(beta_id: str, payload: SectionInsert, user: UserDocument) -> BetaItem:
        beta = await BetaDocsCoreService.get_authorized_beta(beta_id, user.id)

        if isinstance(payload.data, RouteMedia) and isinstance(payload.data.content, VideoMedia):
            from app.services.streaming import StreamingService
            metadata = await StreamingService.extract_video_metadata(payload.data.content.video_url)
            payload.data.content.thumbnail_url = metadata.get("thumbnail_url") or ""
            payload.data.content.duration_seconds = metadata.get("duration_seconds", 0)

        if payload.order == -1:
            beta.items.append(payload.data)
        else:
            if len(beta.items) < payload.order:
                raise HTTPException(status_code=400, detail="Invalid order")
            beta.items.insert(payload.order, payload.data)

        BetaDocsCoreService.sync_thumbnail(beta)
        await beta.save()
        return payload.data

    @staticmethod
    async def delete_section(beta_id: str, payload: SectionDelete, user: UserDocument) -> None:
        beta = await BetaDocsCoreService.get_authorized_beta(beta_id, user.id)

        if len(beta.items) <= payload.order:
            raise HTTPException(status_code=400, detail="Invalid order")
        deleted_item = beta.items.pop(payload.order)

        BetaDocsCoreService.sync_thumbnail(beta)
        await beta.save()

        if isinstance(deleted_item, RouteScheme):
            if deleted_item.image_url:
                try:
                    await StorageService.delete_file(deleted_item.image_url)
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
        return None

    @staticmethod
    async def reorder_section(beta_id: str, payload: SectionReorder, user: UserDocument) -> None:
        beta = await BetaDocsCoreService.get_authorized_beta(beta_id, user.id)

        if len(beta.items) <= payload.old_order or len(beta.items) <= payload.new_order:
            raise HTTPException(status_code=400, detail="Invalid order")
        
        item = beta.items.pop(payload.old_order)
        beta.items.insert(payload.new_order, item)

        BetaDocsCoreService.sync_thumbnail(beta)
        await beta.save()
        return None

    @staticmethod
    async def get_route_betas(route_id: str) -> list[BetaDocument]:
        from beanie import PydanticObjectId
        try:
            route_oid = PydanticObjectId(route_id)
        except Exception:
            raise HTTPException(status_code=400, detail="Invalid route ID")
        betas = await BetaDocument.find(BetaDocument.route_id == route_oid).to_list()
        return betas
