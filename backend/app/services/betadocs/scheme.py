from typing import Optional
from fastapi import HTTPException, UploadFile
from app.models.users import UserDocument
from app.schemas.betadocs import (
    MAX_HOLDS_PER_SCHEME,
    RouteScheme, SchemeUpdateResponse, CanvasUpdateResponse, AddHold, UpdateHold, UpdateAllHolds,
)
from app.services.storage import StorageService
from app.services.doc_versioning import ensure_expected_version
from .base import BetaDocsBaseService

class BetaDocsSchemeService(BetaDocsBaseService):
    @staticmethod
    async def update_scheme_image(beta_id: str, item_id: str, file: UploadFile, user: UserDocument) -> SchemeUpdateResponse:
        # Authorize and validate the target before uploading, then re-read the document
        # afterwards: the upload stays outside the read-modify-write window.
        beta = await BetaDocsSchemeService.get_authorized_beta(beta_id, user)
        BetaDocsSchemeService.get_section(beta, item_id, RouteScheme)
        ensure_expected_version(beta)

        url, thumb_url, width, height = await StorageService.upload_image_and_thumbnail(file, folder="schemes")

        try:
            beta = await BetaDocsSchemeService.get_authorized_beta(beta_id, user)
            item = BetaDocsSchemeService.get_section(beta, item_id, RouteScheme)
            old_files = (item.image_url, item.thumbnail_url)
            item.image_url = url
            item.thumbnail_url = thumb_url
            item.width = width
            item.height = height
            BetaDocsSchemeService.sync_thumbnail(beta)
            await BetaDocsSchemeService.commit(beta)
        except Exception:
            await StorageService.delete_files_quietly(url, thumb_url)
            raise

        await StorageService.delete_files_quietly(*old_files)
        return SchemeUpdateResponse(image_url=url, width=width, height=height)

    @staticmethod
    async def update_scheme_canvas(beta_id: str, item_id: str, file: Optional[UploadFile], user: UserDocument) -> CanvasUpdateResponse:
        beta = await BetaDocsSchemeService.get_authorized_beta(beta_id, user)
        BetaDocsSchemeService.get_section(beta, item_id, RouteScheme)
        ensure_expected_version(beta)

        url = width = height = None
        if file:
            url, width, height = await StorageService.upload_image(file, folder="canvases")

        try:
            beta = await BetaDocsSchemeService.get_authorized_beta(beta_id, user)
            item = BetaDocsSchemeService.get_section(beta, item_id, RouteScheme)
            old_url = item.canvas_url
            item.canvas_url = url
            await BetaDocsSchemeService.commit(beta)
        except Exception:
            await StorageService.delete_files_quietly(url)
            raise

        await StorageService.delete_files_quietly(old_url)
        return CanvasUpdateResponse(canvas_url=url, width=width, height=height)

    @staticmethod
    async def add_hold(beta_id: str, item_id: str, payload: AddHold, user: UserDocument) -> None:
        beta = await BetaDocsSchemeService.get_authorized_beta(beta_id, user)
        item = BetaDocsSchemeService.get_section(beta, item_id, RouteScheme)

        if len(item.holds) >= MAX_HOLDS_PER_SCHEME:
            raise HTTPException(
                status_code=400,
                detail="MAX_HOLDS_EXCEEDED",
            )

        if any(h.id == payload.hold.id for h in item.holds):
            raise HTTPException(status_code=409, detail="ITEM_ID_CONFLICT")

        if payload.insert_at == -1:
            item.holds.append(payload.hold)
        else:
            if payload.insert_at < 0 or payload.insert_at > len(item.holds):
                raise HTTPException(status_code=400, detail="INVALID_HOLD_ORDER")
            item.holds.insert(payload.insert_at, payload.hold)

        await BetaDocsSchemeService.commit(beta)
        return None

    @staticmethod
    async def remove_hold(beta_id: str, item_id: str, hold_id: str, user: UserDocument) -> None:
        beta = await BetaDocsSchemeService.get_authorized_beta(beta_id, user)
        item = BetaDocsSchemeService.get_section(beta, item_id, RouteScheme)

        index = next((i for i, h in enumerate(item.holds) if h.id == hold_id), None)
        if index is None:
            raise HTTPException(status_code=404, detail="HOLD_NOT_FOUND")
        item.holds.pop(index)

        await BetaDocsSchemeService.commit(beta)
        return None

    @staticmethod
    async def update_hold(beta_id: str, item_id: str, hold_id: str, payload: UpdateHold, user: UserDocument) -> None:
        beta = await BetaDocsSchemeService.get_authorized_beta(beta_id, user)
        item = BetaDocsSchemeService.get_section(beta, item_id, RouteScheme)

        if payload.hold.id != hold_id:
            # A hold's id is its identity — mentions elsewhere in the document link to
            # it directly, so an update must never change what id it's known by.
            raise HTTPException(status_code=400, detail="HOLD_ID_MISMATCH")

        index = next((i for i, h in enumerate(item.holds) if h.id == hold_id), None)
        if index is None:
            raise HTTPException(status_code=404, detail="HOLD_NOT_FOUND")
        item.holds[index] = payload.hold

        await BetaDocsSchemeService.commit(beta)
        return None

    @staticmethod
    async def update_all_holds(beta_id: str, item_id: str, payload: UpdateAllHolds, user: UserDocument) -> None:
        beta = await BetaDocsSchemeService.get_authorized_beta(beta_id, user)
        item = BetaDocsSchemeService.get_section(beta, item_id, RouteScheme)

        ids = [h.id for h in payload.holds]
        if len(ids) != len(set(ids)):
            raise HTTPException(status_code=400, detail="DUPLICATE_HOLD_ID")

        item.holds = payload.holds

        await BetaDocsSchemeService.commit(beta)
        return None
