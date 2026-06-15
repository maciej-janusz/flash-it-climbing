import pytest
from fastapi import HTTPException, UploadFile
from io import BytesIO
from app.services.betadocs import BetaDocsCoreService, BetaDocsSchemeService
from app.models.betadocs import BetaDocument
from app.schemas.betadocs import (
    BetaCreate,
    SectionInsert,
    RouteScheme,
    RouteDesc,
    Hold,
    HoldType,
    AddHold,
    UpdateHold,
)

pytestmark = pytest.mark.asyncio

def create_test_image(width: int, height: int, format: str = "PNG") -> bytes:
    from PIL import Image
    img = Image.new("RGB", (width, height), color="red")
    out = BytesIO()
    img.save(out, format=format)
    return out.getvalue()

async def test_update_scheme_image_and_canvas(test_user, test_route):
    payload = BetaCreate(name="Scheme Beta", route_id=test_route.id)
    beta_data = await BetaDocsCoreService.create_beta(payload, test_user)
    beta_id_str = str(beta_data["id"])
    
    scheme_item = RouteScheme(image_url="http://old.png", height=100, width=200, holds=[])
    await BetaDocsCoreService.insert_section(beta_id_str, SectionInsert(order=-1, data=scheme_item), test_user)
    
    image_bytes = create_test_image(400, 300, "PNG")
    upload_file = UploadFile(
        file=BytesIO(image_bytes),
        filename="new_scheme.png",
        headers={"content-type": "image/png"}
    )
    await BetaDocsSchemeService.update_scheme_image(beta_id_str, 0, upload_file, test_user)
    
    canvas_bytes = create_test_image(400, 300, "PNG")
    upload_canvas = UploadFile(
        file=BytesIO(canvas_bytes),
        filename="canvas.png",
        headers={"content-type": "image/png"}
    )
    await BetaDocsSchemeService.update_scheme_canvas(beta_id_str, 0, upload_canvas, test_user)
    
    db_beta = await BetaDocument.get(beta_data["id"])
    updated_scheme = db_beta.items[0]
    assert updated_scheme.image_url.endswith(".png")
    assert updated_scheme.height == 300
    assert updated_scheme.width == 400
    assert updated_scheme.canvas_url.endswith(".png")
    
    await BetaDocsSchemeService.update_scheme_canvas(beta_id_str, 0, None, test_user)
    db_beta = await BetaDocument.get(beta_data["id"])
    assert db_beta.items[0].canvas_url is None
    
    await BetaDocsCoreService.insert_section(beta_id_str, SectionInsert(order=-1, data=RouteDesc(description="text")), test_user)
    
    fail_upload = UploadFile(
        file=BytesIO(image_bytes),
        filename="fail.png",
        headers={"content-type": "image/png"}
    )
    with pytest.raises(HTTPException) as exc_info:
        await BetaDocsSchemeService.update_scheme_image(beta_id_str, 1, fail_upload, test_user)
    assert exc_info.value.status_code == 400

async def test_hold_operations(test_user, test_route):
    payload = BetaCreate(name="Hold Beta", route_id=test_route.id)
    beta_data = await BetaDocsCoreService.create_beta(payload, test_user)
    beta_id_str = str(beta_data["id"])
    
    scheme_item = RouteScheme(image_url="http://scheme.png", height=100, width=200, holds=[])
    await BetaDocsCoreService.insert_section(beta_id_str, SectionInsert(order=-1, data=scheme_item), test_user)
    
    hold1 = Hold(type=HoldType.LEFT, x=0.1, y=0.2, size=0.05)
    hold1_updated = Hold(type=HoldType.RIGHT, x=0.5, y=0.5, size=0.1)
    hold2 = Hold(type=HoldType.RIGHT, x=0.5, y=0.6, size=0.1)
    
    await BetaDocsSchemeService.add_hold(beta_id_str, 0, AddHold(order=-1, hold=hold1), test_user)
    await BetaDocsSchemeService.add_hold(beta_id_str, 0, AddHold(order=0, hold=hold2), test_user)
    
    db_beta = await BetaDocument.get(beta_data["id"])
    holds = db_beta.items[0].holds
    assert len(holds) == 2
    assert holds[0].type == HoldType.RIGHT.value
    assert holds[1].type == HoldType.LEFT.value
    
    hold3 = Hold(type=HoldType.FOOT, x=0.9, y=0.9, size=0.2)
    await BetaDocsSchemeService.update_hold(beta_id_str, 0, 1, UpdateHold(hold=hold3), test_user)
    
    db_beta = await BetaDocument.get(beta_data["id"])
    assert db_beta.items[0].holds[1].type == HoldType.FOOT.value
    
    await BetaDocsSchemeService.update_hold(beta_id_str, 0, -1, UpdateHold(hold=hold1), test_user)
    db_beta = await BetaDocument.get(beta_data["id"])
    assert db_beta.items[0].holds[-1].type == HoldType.LEFT.value
    
    await BetaDocsSchemeService.remove_hold(beta_id_str, 0, 0, test_user)
    db_beta = await BetaDocument.get(beta_data["id"])
    assert len(db_beta.items[0].holds) == 1
    
    await BetaDocsSchemeService.remove_hold(beta_id_str, 0, -1, test_user)
    db_beta = await BetaDocument.get(beta_data["id"])
    assert len(db_beta.items[0].holds) == 0
