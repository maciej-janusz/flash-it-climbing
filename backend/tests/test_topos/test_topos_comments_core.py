import pytest
import pytest_asyncio
from beanie import PydanticObjectId
from fastapi import HTTPException

from app.models.routebase import CragDocument
from app.services.topos import ToposCoreService
from app.services.topos.comments import ToposCommentsService
from app.models.topos import TopoDocument
from app.models.comments import TopoComment
from app.schemas.topos import TopoCreate
from app.schemas.comments import CommentCreate

pytestmark = pytest.mark.asyncio


@pytest_asyncio.fixture()
async def test_crag(db):
    crag = CragDocument(
        name="Test Crag",
        area="Test Area",
        country_id=PydanticObjectId(),
        country_name="Testland",
    )
    await crag.insert()
    return crag


async def _create_topo(test_user, test_crag):
    topo_data = await ToposCoreService.create_topo(TopoCreate(crag_id=test_crag.id), test_user)
    return str(topo_data["id"])


async def test_create_top_level_comment(test_user, test_crag):
    topo_id = await _create_topo(test_user, test_crag)

    comment = await ToposCommentsService.create_comment(
        topo_id, CommentCreate(content="Nice topo"), test_user
    )

    assert comment.content == "Nice topo"
    assert comment.parent_comment_id is None

    topo = await TopoDocument.get(topo_id)
    assert topo.comments_count == 1


async def test_create_reply_comment(test_user, other_user, test_crag):
    topo_id = await _create_topo(test_user, test_crag)

    parent = await ToposCommentsService.create_comment(topo_id, CommentCreate(content="Top level"), test_user)
    reply = await ToposCommentsService.create_comment(
        topo_id, CommentCreate(content="A reply", parent_comment_id=str(parent.id)), other_user
    )

    assert reply.parent_comment_id == parent.id

    topo = await TopoDocument.get(topo_id)
    assert topo.comments_count == 2


async def test_create_reply_to_comment_on_different_topo_rejected(test_user, test_crag):
    topo_id_1 = await _create_topo(test_user, test_crag)
    topo_id_2 = await _create_topo(test_user, test_crag)

    parent = await ToposCommentsService.create_comment(topo_id_1, CommentCreate(content="On topo 1"), test_user)

    with pytest.raises(HTTPException) as exc_info:
        await ToposCommentsService.create_comment(
            topo_id_2, CommentCreate(content="Reply", parent_comment_id=str(parent.id)), test_user
        )
    assert exc_info.value.status_code == 400


async def test_list_comments_ascending_order(test_user, test_crag):
    topo_id = await _create_topo(test_user, test_crag)

    first = await ToposCommentsService.create_comment(topo_id, CommentCreate(content="First"), test_user)
    second = await ToposCommentsService.create_comment(topo_id, CommentCreate(content="Second"), test_user)

    comments = await ToposCommentsService.list_comments(topo_id)
    assert [c.id for c in comments] == [first.id, second.id]


async def test_delete_comment_as_author(test_user, test_crag):
    topo_id = await _create_topo(test_user, test_crag)
    comment = await ToposCommentsService.create_comment(topo_id, CommentCreate(content="Mine"), test_user)

    await ToposCommentsService.delete_comment(topo_id, str(comment.id), test_user)

    refreshed = await TopoComment.get(comment.id)
    assert refreshed.is_deleted is True

    topo = await TopoDocument.get(topo_id)
    assert topo.comments_count == 0


async def test_delete_comment_cascades_to_replies(test_user, other_user, test_crag):
    topo_id = await _create_topo(test_user, test_crag)
    parent = await ToposCommentsService.create_comment(topo_id, CommentCreate(content="Parent"), test_user)
    reply = await ToposCommentsService.create_comment(
        topo_id, CommentCreate(content="Reply", parent_comment_id=str(parent.id)), other_user
    )
    grandchild = await ToposCommentsService.create_comment(
        topo_id, CommentCreate(content="Grandchild", parent_comment_id=str(reply.id)), test_user
    )

    await ToposCommentsService.delete_comment(topo_id, str(parent.id), test_user)

    comments = await ToposCommentsService.list_comments(topo_id)
    assert comments == []

    for deleted_id in (parent.id, reply.id, grandchild.id):
        refreshed = await TopoComment.get(deleted_id)
        assert refreshed.is_deleted is True

    topo = await TopoDocument.get(topo_id)
    assert topo.comments_count == 0


async def test_delete_comment_as_non_author_forbidden(test_user, other_user, test_crag):
    topo_id = await _create_topo(test_user, test_crag)
    comment = await ToposCommentsService.create_comment(topo_id, CommentCreate(content="Mine"), test_user)

    with pytest.raises(HTTPException) as exc_info:
        await ToposCommentsService.delete_comment(topo_id, str(comment.id), other_user)
    assert exc_info.value.status_code == 403


async def test_delete_comment_as_superuser_allowed(test_user, test_superuser, test_crag):
    topo_id = await _create_topo(test_user, test_crag)
    comment = await ToposCommentsService.create_comment(topo_id, CommentCreate(content="Mine"), test_user)

    await ToposCommentsService.delete_comment(topo_id, str(comment.id), test_superuser)

    refreshed = await TopoComment.get(comment.id)
    assert refreshed.is_deleted is True


async def test_delete_topo_cascades_comments(test_user, test_crag):
    topo_id = await _create_topo(test_user, test_crag)
    await ToposCommentsService.create_comment(topo_id, CommentCreate(content="One"), test_user)
    await ToposCommentsService.create_comment(topo_id, CommentCreate(content="Two"), test_user)

    await ToposCoreService.delete_topo(topo_id, test_user)

    remaining = await TopoComment.find({"topo_id": PydanticObjectId(topo_id)}).count()
    assert remaining == 0
