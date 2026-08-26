from typing import Optional
from fastapi import HTTPException, UploadFile
from app.models.users import UserDocument
from app.schemas.betadocs import (
    MAX_HOLDS_PER_SCHEME,
    RouteScheme, SchemeUpdateResponse, CanvasUpdateResponse, AddHold, UpdateHold, UpdateAllHolds,
)
from app.services.storage import StorageService
from .base import BetaDocsBaseService

class BetaDocsSchemeService(BetaDocsBaseService):
    @staticmethod
    async def update_scheme_image(beta_id: str, section_id: int, file: UploadFile, user: UserDocument) -> SchemeUpdateResponse:
        beta = await BetaDocsSchemeService.get_authorized_beta(beta_id, user)
        item = BetaDocsSchemeService.get_section(beta, section_id, RouteScheme)
            
        old_url = item.image_url

        url, thumb_url, width, height = await StorageService.upload_image_and_thumbnail(file, folder="schemes")
        
        try:
            item.image_url = url
            item.thumbnail_url = thumb_url
            item.width = width
            item.height = height
            BetaDocsSchemeService.sync_thumbnail(beta)
            await beta.save()
        except Exception as e:
            try:
                await StorageService.delete_file(url)
                await StorageService.delete_file(thumb_url)
            except Exception:
                pass
            raise e
            
        if old_url:
            try:
                await StorageService.delete_file(old_url)
            except Exception:
                pass
                
        return SchemeUpdateResponse(image_url=url, width=width, height=height)

    @staticmethod
    async def update_scheme_canvas(beta_id: str, section_id: int, file: Optional[UploadFile], user: UserDocument) -> CanvasUpdateResponse:
        beta = await BetaDocsSchemeService.get_authorized_beta(beta_id, user)
        item = BetaDocsSchemeService.get_section(beta, section_id, RouteScheme)
        
        old_url = item.canvas_url

        if file:
            url, width, height = await StorageService.upload_image(file, folder="canvases")
            try:
                item.canvas_url = url
                await beta.save()
            except Exception as e:
                try:
                    await StorageService.delete_file(url)
                except Exception:
                    pass
                raise e
            if old_url:
                try:
                    await StorageService.delete_file(old_url)
                except Exception:
                    pass
            return CanvasUpdateResponse(canvas_url=url, width=width, height=height)
        else:
            item.canvas_url = None
            await beta.save()
            if old_url:
                try:
                    await StorageService.delete_file(old_url)
                except Exception:
                    pass
            return CanvasUpdateResponse(canvas_url=None, width=None, height=None)

    @staticmethod
    async def add_hold(beta_id: str, section_id: int, payload: AddHold, user: UserDocument) -> None:
        beta = await BetaDocsSchemeService.get_authorized_beta(beta_id, user)
        item = BetaDocsSchemeService.get_section(beta, section_id, RouteScheme)

        if len(item.holds) >= MAX_HOLDS_PER_SCHEME:
            raise HTTPException(
                status_code=400,
                detail=f"A scheme cannot have more than {MAX_HOLDS_PER_SCHEME} holds",
            )

        if payload.order == -1:
            item.holds.append(payload.hold)
        else:
            if payload.order < 0 or payload.order > len(item.holds):
                raise HTTPException(status_code=400, detail="Invalid hold order")
            item.holds.insert(payload.order, payload.hold)
            
        await beta.save()
        return None

    @staticmethod
    async def remove_hold(beta_id: str, section_id: int, hold_index: int, user: UserDocument) -> None:
        beta = await BetaDocsSchemeService.get_authorized_beta(beta_id, user)
        item = BetaDocsSchemeService.get_section(beta, section_id, RouteScheme)
        
        if hold_index == -1:
            if len(item.holds) == 0:
                raise HTTPException(status_code=400, detail="No holds to remove")
            item.holds.pop()
        else:
            if hold_index < 0 or hold_index >= len(item.holds):
                raise HTTPException(status_code=400, detail="Invalid hold index")
            item.holds.pop(hold_index)
            
        await beta.save()
        return None

    @staticmethod
    async def update_hold(beta_id: str, section_id: int, hold_index: int, payload: UpdateHold, user: UserDocument) -> None:
        beta = await BetaDocsSchemeService.get_authorized_beta(beta_id, user)
        item = BetaDocsSchemeService.get_section(beta, section_id, RouteScheme)
        
        if hold_index == -1:
            if len(item.holds) == 0:
                raise HTTPException(status_code=400, detail="No holds to update")
            item.holds[-1] = payload.hold
        else:
            if hold_index < 0 or hold_index >= len(item.holds):
                raise HTTPException(status_code=400, detail="Invalid hold index")
            item.holds[hold_index] = payload.hold
            
        await beta.save()
        return None

    @staticmethod
    async def update_all_holds(beta_id: str, section_id: int, payload: UpdateAllHolds, user: UserDocument) -> None:
        beta = await BetaDocsSchemeService.get_authorized_beta(beta_id, user)
        item = BetaDocsSchemeService.get_section(beta, section_id, RouteScheme)
        
        item.holds = payload.holds
            
        await beta.save()
        return None
