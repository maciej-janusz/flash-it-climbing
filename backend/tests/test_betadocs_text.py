import pytest
from app.services.betadocs import BetaDocsCoreService, BetaDocsTextService
from app.models.betadocs import BetaDocument
from app.schemas.betadocs import (
    BetaCreate,
    SectionInsert,
    RouteDesc,
    UpdateText,
)

pytestmark = pytest.mark.asyncio

async def test_update_text(test_user, test_route):
    payload = BetaCreate(name="Text Beta", route_id=test_route.id)
    beta_data = await BetaDocsCoreService.create_beta(payload, test_user)
    beta_id_str = str(beta_data["id"])
    
    desc_item = RouteDesc(description="HelloWorld")
    await BetaDocsCoreService.insert_section(beta_id_str, SectionInsert(order=-1, data=desc_item), test_user)
    
    await BetaDocsTextService.update_text(
        beta_id_str,
        0,
        UpdateText(description="Hello Python"),
        test_user
    )
    
    db_beta = await BetaDocument.get(beta_data["id"])
    assert db_beta.items[0].description == "Hello Python"

    await BetaDocsTextService.update_text(
        beta_id_str,
        0,
        UpdateText(description="Hello Awesome Python!"),
        test_user
    )
    
    db_beta = await BetaDocument.get(beta_data["id"])
    assert db_beta.items[0].description == "Hello Awesome Python!"
