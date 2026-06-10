import pytest
from app.models.betadocs import BetaDocument
from app.schemas.betadocs import ItemType, MediaType, HoldType
from io import BytesIO

pytestmark = pytest.mark.asyncio

def create_test_image(width: int, height: int, format: str = "PNG") -> bytes:
    from PIL import Image
    img = Image.new("RGB", (width, height), color="red")
    out = BytesIO()
    img.save(out, format=format)
    return out.getvalue()

async def test_api_create_get_delete_beta(client, test_route):
    # 1. Create Beta
    payload = {
        "name": "API Test Beta",
        "route_id": str(test_route.id)
    }
    response = client.post("/v1/betadocs/beta", json=payload)
    assert response.status_code == 200
    res_data = response.json()
    assert res_data["name"] == "API Test Beta"
    beta_id = res_data["_id"]
    
    # 2. Get Beta
    response = client.get(f"/v1/betadocs/beta/{beta_id}")
    assert response.status_code == 200
    res_data = response.json()
    assert res_data["name"] == "API Test Beta"
    assert res_data["items"] == []
    
    # 3. Delete Beta
    response = client.delete(f"/v1/betadocs/beta/{beta_id}")
    assert response.status_code == 204
    
    # Verify deleted
    response = client.get(f"/v1/betadocs/beta/{beta_id}")
    assert response.status_code == 404

async def test_api_update_name(client, test_route):
    # Setup
    payload = {"name": "Old API Name", "route_id": str(test_route.id)}
    beta_id = client.post("/v1/betadocs/beta", json=payload).json()["_id"]
    
    # Rename
    response = client.put(f"/v1/betadocs/name/{beta_id}", json={"name": "New API Name"})
    assert response.status_code == 204
    
    # Verify
    db_beta = await BetaDocument.get(beta_id)
    assert db_beta.name == "New API Name"

async def test_api_insert_and_delete_section(client, test_route):
    # Setup
    payload = {"name": "Sections API", "route_id": str(test_route.id)}
    beta_id = client.post("/v1/betadocs/beta", json=payload).json()["_id"]
    
    # Insert Section
    section_payload = {
        "order": -1,
        "data": {
            "item_type": "desc",
            "description": "Start here"
        }
    }
    response = client.post(f"/v1/betadocs/section/{beta_id}", json=section_payload)
    assert response.status_code == 200
    assert response.json()["item_type"] == "desc"
    
    # Verify insert
    db_beta = await BetaDocument.get(beta_id)
    assert len(db_beta.items) == 1
    assert db_beta.items[0].description == "Start here"
    
    # Delete Section
    delete_payload = {
        "order": 0
    }
    response = client.request("DELETE", f"/v1/betadocs/section/{beta_id}", json=delete_payload)
    assert response.status_code == 204
    
    # Verify delete
    db_beta = await BetaDocument.get(beta_id)
    assert len(db_beta.items) == 0

async def test_api_scheme_image_and_canvas(client, test_route):
    # Setup
    payload = {"name": "Scheme API", "route_id": str(test_route.id)}
    beta_id = client.post("/v1/betadocs/beta", json=payload).json()["_id"]
    
    # Insert scheme section
    section_payload = {
        "order": -1,
        "data": {
            "item_type": "scheme",
            "image_url": "http://init.png",
            "height": 100,
            "width": 200,
            "holds": []
        }
    }
    client.post(f"/v1/betadocs/section/{beta_id}", json=section_payload)
    
    # 1. Update image via multipart upload
    image_bytes = create_test_image(400, 300, "PNG")
    files = {"file": ("new_scheme.png", image_bytes, "image/png")}
    response = client.put(f"/v1/betadocs/{beta_id}/section/0/image", files=files)
    assert response.status_code == 200
    data = response.json()
    assert "image_url" in data
    assert data["width"] > 0

    # 2. Update canvas via multipart upload
    canvas_bytes = create_test_image(100, 100, "PNG")
    files = {"file": ("canvas.png", canvas_bytes, "image/png")}
    response = client.put(f"/v1/betadocs/{beta_id}/section/0/canvas", files=files)
    assert response.status_code == 200
    assert "canvas_url" in response.json()

    # Verify updates in DB
    db_beta = await BetaDocument.get(beta_id)
    assert db_beta.items[0].image_url.endswith(".png")
    assert db_beta.items[0].height == 300
    assert db_beta.items[0].width == 400
    assert db_beta.items[0].canvas_url.endswith(".png")
    
    # 3. Clear canvas by omitting file
    response = client.put(f"/v1/betadocs/{beta_id}/section/0/canvas")
    assert response.status_code == 200
    assert response.json()["canvas_url"] is None

    db_beta = await BetaDocument.get(beta_id)
    assert db_beta.items[0].canvas_url is None

async def test_api_hold_operations(client, test_route):
    # Setup
    payload = {"name": "Hold API", "route_id": str(test_route.id)}
    beta_id = client.post("/v1/betadocs/beta", json=payload).json()["_id"]
    
    # Insert scheme section
    section_payload = {
        "order": -1,
        "data": {
            "item_type": "scheme",
            "image_url": "http://init.png",
            "height": 100,
            "width": 200,
            "holds": []
        }
    }
    client.post(f"/v1/betadocs/section/{beta_id}", json=section_payload)
    
    hold = {
        "type": "crimp",
        "x": 0.5,
        "y": 0.5,
        "size": 0.1,
        "angle": 90.0
    }
    
    # 1. Add hold
    add_payload = {
        "order": -1,
        "hold": hold
    }
    response = client.post(f"/v1/betadocs/{beta_id}/section/0/hold", json=add_payload)
    assert response.status_code == 204
    
    # Verify hold added
    db_beta = await BetaDocument.get(beta_id)
    assert len(db_beta.items[0].holds) == 1
    assert db_beta.items[0].holds[0].type == HoldType.CRIMP.value
    
    # 2. Update hold
    new_hold = {
        "type": "jug",
        "x": 0.1,
        "y": 0.1,
        "size": 0.2,
        "angle": 0.0
    }
    update_payload = {
        "hold": new_hold
    }
    response = client.put(f"/v1/betadocs/{beta_id}/section/0/hold/0", json=update_payload)
    assert response.status_code == 204
    
    # Verify hold updated
    db_beta = await BetaDocument.get(beta_id)
    assert db_beta.items[0].holds[0].type == HoldType.JUG.value
    
    # 3. Remove hold
    response = client.delete(f"/v1/betadocs/{beta_id}/section/0/hold/0")
    assert response.status_code == 204
    
    # Verify hold removed
    db_beta = await BetaDocument.get(beta_id)
    assert len(db_beta.items[0].holds) == 0

async def test_api_update_text(client, test_route):
    # Setup
    payload = {"name": "Text API", "route_id": str(test_route.id)}
    beta_id = client.post("/v1/betadocs/beta", json=payload).json()["_id"]
    
    # Insert description section
    section_payload = {
        "order": -1,
        "data": {
            "item_type": "desc",
            "description": "Start"
        }
    }
    client.post(f"/v1/betadocs/section/{beta_id}", json=section_payload)
    
    # Update text
    text_payload = {
        "ops": [
            {
                "type": "delete",
                "pos": 0,
                "length": 5
            },
            {
                "type": "insert",
                "pos": 0,
                "text": "Finished"
            }
        ]
    }
    response = client.put(f"/v1/betadocs/{beta_id}/section/0/text", json=text_payload)
    assert response.status_code == 204
    
    # Verify
    db_beta = await BetaDocument.get(beta_id)
    assert db_beta.items[0].description == "Finished"
