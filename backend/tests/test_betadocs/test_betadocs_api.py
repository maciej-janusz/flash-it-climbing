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

async def test_api_create_get_delete_beta(auth_client, test_route):
    # 1. Create Beta
    payload = {
        "route_id": str(test_route.id)
    }
    response = await auth_client.post("/v1/betadocs/beta", json=payload)
    assert response.status_code == 200
    res_data = response.json()
    assert res_data["name"].startswith(test_route.name)
    beta_id = res_data["_id"]
    
    # 2. Get Beta
    response = await auth_client.get(f"/v1/betadocs/beta/{beta_id}")
    assert response.status_code == 200
    res_data = response.json()
    assert res_data["name"].startswith(test_route.name)
    assert res_data["items"] == []
    
    # 3. Delete Beta
    response = await auth_client.delete(f"/v1/betadocs/beta/{beta_id}")
    assert response.status_code == 204
    
    # Verify deleted
    response = await auth_client.get(f"/v1/betadocs/beta/{beta_id}")
    assert response.status_code == 404

async def test_api_update_name(auth_client, test_route):
    # Setup
    payload = {"route_id": str(test_route.id)}
    response = await auth_client.post("/v1/betadocs/beta", json=payload)
    beta_id = response.json()["_id"]
    
    # Rename
    response = await auth_client.put(f"/v1/betadocs/name/{beta_id}", json={"name": "New API Name"})
    assert response.status_code == 204
    
    # Verify
    db_beta = await BetaDocument.get(beta_id)
    assert db_beta.name == "New API Name"

async def test_api_insert_and_delete_section(auth_client, test_route):
    # Setup
    payload = {"route_id": str(test_route.id)}
    response = await auth_client.post("/v1/betadocs/beta", json=payload)
    beta_id = response.json()["_id"]
    
    # Insert Section
    section_payload = {
        "insert_at": -1,
        "data": {
            "item_type": "desc",
            "description": "Start here"
        }
    }
    response = await auth_client.post(f"/v1/betadocs/section/{beta_id}", json=section_payload)
    assert response.status_code == 200
    assert response.json()["item_type"] == "desc"
    item_id = response.json()["id"]

    # Verify insert
    db_beta = await BetaDocument.get(beta_id)
    assert len(db_beta.items) == 1
    assert db_beta.items[0].description == "Start here"

    # Delete Section
    delete_payload = {
        "item_id": item_id
    }
    response = await auth_client.request("DELETE", f"/v1/betadocs/section/{beta_id}", json=delete_payload)
    assert response.status_code == 204
    
    # Verify delete
    db_beta = await BetaDocument.get(beta_id)
    assert len(db_beta.items) == 0

async def test_api_scheme_image_and_canvas(auth_client, test_route):
    # Setup
    payload = {"route_id": str(test_route.id)}
    response = await auth_client.post("/v1/betadocs/beta", json=payload)
    beta_id = response.json()["_id"]
    
    # Insert scheme section
    section_payload = {
        "insert_at": -1,
        "data": {
            "item_type": "scheme",
            "image_url": "http://init.png",
            "height": 100,
            "width": 200,
            "holds": []
        }
    }
    insert_response = await auth_client.post(f"/v1/betadocs/section/{beta_id}", json=section_payload)
    item_id = insert_response.json()["id"]

    # 1. Update image via multipart upload
    image_bytes = create_test_image(400, 300, "PNG")
    files = {"file": ("new_scheme.png", image_bytes, "image/png")}
    response = await auth_client.put(f"/v1/betadocs/{beta_id}/section/{item_id}/image", files=files)
    assert response.status_code == 200
    data = response.json()
    assert "image_url" in data
    assert data["width"] > 0

    # 2. Update canvas via multipart upload
    canvas_bytes = create_test_image(100, 100, "PNG")
    files = {"file": ("canvas.png", canvas_bytes, "image/png")}
    response = await auth_client.put(f"/v1/betadocs/{beta_id}/section/{item_id}/canvas", files=files)
    assert response.status_code == 200
    assert "canvas_url" in response.json()

    # Verify updates in DB
    db_beta = await BetaDocument.get(beta_id)
    assert db_beta.items[0].image_url.endswith(".webp")
    assert db_beta.items[0].height == 300
    assert db_beta.items[0].width == 400
    assert db_beta.items[0].canvas_url.endswith(".webp")

    # 3. Clear canvas by omitting file
    response = await auth_client.put(f"/v1/betadocs/{beta_id}/section/{item_id}/canvas")
    assert response.status_code == 200
    assert response.json()["canvas_url"] is None

    db_beta = await BetaDocument.get(beta_id)
    assert db_beta.items[0].canvas_url is None

async def test_api_hold_operations(auth_client, test_route):
    # Setup
    payload = {"route_id": str(test_route.id)}
    response = await auth_client.post("/v1/betadocs/beta", json=payload)
    beta_id = response.json()["_id"]
    
    # Insert scheme section
    section_payload = {
        "insert_at": -1,
        "data": {
            "item_type": "scheme",
            "image_url": "http://init.png",
            "height": 100,
            "width": 200,
            "holds": []
        }
    }
    insert_response = await auth_client.post(f"/v1/betadocs/section/{beta_id}", json=section_payload)
    item_id = insert_response.json()["id"]

    hold = {
        "type": "left",
        "x": 0.5,
        "y": 0.5,
        "size": 0.1
    }

    # 1. Add hold
    add_payload = {
        "insert_at": -1,
        "hold": hold
    }
    response = await auth_client.post(f"/v1/betadocs/{beta_id}/section/{item_id}/hold", json=add_payload)
    assert response.status_code == 204

    # Verify hold added
    db_beta = await BetaDocument.get(beta_id)
    assert len(db_beta.items[0].holds) == 1
    assert db_beta.items[0].holds[0].type == HoldType.LEFT.value
    hold_id = db_beta.items[0].holds[0].id
    # 2. Update hold
    new_hold = {
        "id": hold_id,
        "type": "right",
        "x": 0.6,
        "y": 0.6,
        "size": 0.2
    }
    update_payload = {
        "hold": new_hold
    }
    response = await auth_client.put(f"/v1/betadocs/{beta_id}/section/{item_id}/hold/{hold_id}", json=update_payload)
    assert response.status_code == 204

    # Verify hold updated
    db_beta = await BetaDocument.get(beta_id)
    assert db_beta.items[0].holds[0].type == HoldType.RIGHT.value

    # 3. Remove hold
    response = await auth_client.delete(f"/v1/betadocs/{beta_id}/section/{item_id}/hold/{hold_id}")
    assert response.status_code == 204
    
    # Verify hold removed
    db_beta = await BetaDocument.get(beta_id)
    assert len(db_beta.items[0].holds) == 0

async def test_api_update_text(auth_client, test_route):
    # Setup
    payload = {"route_id": str(test_route.id)}
    response = await auth_client.post("/v1/betadocs/beta", json=payload)
    beta_id = response.json()["_id"]
    
    # Insert description section
    section_payload = {
        "insert_at": -1,
        "data": {
            "item_type": "desc",
            "description": "Start"
        }
    }
    insert_response = await auth_client.post(f"/v1/betadocs/section/{beta_id}", json=section_payload)
    item_id = insert_response.json()["id"]

    # Update text
    text_payload = {
        "description": "Finished"
    }
    response = await auth_client.put(f"/v1/betadocs/{beta_id}/section/{item_id}/text", json=text_payload)
    assert response.status_code == 204
    
    # Verify
    db_beta = await BetaDocument.get(beta_id)
    assert db_beta.items[0].description == "Finished"
