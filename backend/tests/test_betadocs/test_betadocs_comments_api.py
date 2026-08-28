import pytest
from beanie import PydanticObjectId
from httpx import AsyncClient

pytestmark = pytest.mark.asyncio


async def _create_beta(auth_client: AsyncClient, test_route):
    res = await auth_client.post("/v1/betadocs/beta", json={"route_id": str(test_route.id)})
    return res.json()["_id"]


async def test_create_and_list_comments(auth_client: AsyncClient, client: AsyncClient, test_route):
    beta_id = await _create_beta(auth_client, test_route)

    res = await auth_client.post(f"/v1/betadocs/beta/{beta_id}/comments", json={"content": "Nice line"})
    assert res.status_code == 201
    data = res.json()
    assert data["content"] == "Nice line"
    assert data["parent_comment_id"] is None

    # Anonymous users can read comments
    list_res = await client.get(f"/v1/betadocs/beta/{beta_id}/comments")
    assert list_res.status_code == 200
    assert len(list_res.json()) == 1


async def test_create_comment_unauthenticated_rejected(client: AsyncClient, auth_client: AsyncClient, test_route):
    beta_id = await _create_beta(auth_client, test_route)

    res = await client.post(f"/v1/betadocs/beta/{beta_id}/comments", json={"content": "hi"})
    assert res.status_code == 401


async def test_delete_own_comment(auth_client: AsyncClient, test_route):
    beta_id = await _create_beta(auth_client, test_route)
    create_res = await auth_client.post(f"/v1/betadocs/beta/{beta_id}/comments", json={"content": "Mine"})
    comment_id = create_res.json()["_id"]

    del_res = await auth_client.delete(f"/v1/betadocs/beta/{beta_id}/comments/{comment_id}")
    assert del_res.status_code == 204

    # Deleted comments are excluded from the list entirely, not just content-hidden.
    list_res = await auth_client.get(f"/v1/betadocs/beta/{beta_id}/comments")
    assert list_res.json() == []


async def test_delete_missing_comment_404(auth_client: AsyncClient, test_route):
    beta_id = await _create_beta(auth_client, test_route)
    res = await auth_client.delete(f"/v1/betadocs/beta/{beta_id}/comments/{PydanticObjectId()}")
    assert res.status_code == 404
