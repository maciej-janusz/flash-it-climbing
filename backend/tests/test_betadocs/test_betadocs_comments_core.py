import pytest
from beanie import PydanticObjectId
from fastapi import HTTPException

from app.services.betadocs import BetaDocsCoreService
from app.services.betadocs.comments import BetaDocsCommentsService
from app.models.betadocs import BetaDocument
from app.models.comments import BetaComment
from app.schemas.betadocs import BetaCreate
from app.schemas.comments import CommentCreate

pytestmark = pytest.mark.asyncio


async def _create_beta(test_user, test_route):
    beta_data = await BetaDocsCoreService.create_beta(BetaCreate(route_id=test_route.id), test_user)
    return str(beta_data["id"])


async def test_create_top_level_comment(test_user, test_route):
    beta_id = await _create_beta(test_user, test_route)

    comment = await BetaDocsCommentsService.create_comment(
        beta_id, CommentCreate(content="Great beta!"), test_user
    )

    assert comment.content == "Great beta!"
    assert comment.parent_comment_id is None
    assert comment.author_id == test_user.id

    beta = await BetaDocument.get(beta_id)
    assert beta.comments_count == 1


async def test_create_reply_comment(test_user, other_user, test_route):
    beta_id = await _create_beta(test_user, test_route)

    parent = await BetaDocsCommentsService.create_comment(
        beta_id, CommentCreate(content="Top level"), test_user
    )
    reply = await BetaDocsCommentsService.create_comment(
        beta_id, CommentCreate(content="A reply", parent_comment_id=str(parent.id)), other_user
    )

    assert reply.parent_comment_id == parent.id

    beta = await BetaDocument.get(beta_id)
    assert beta.comments_count == 2


async def test_create_reply_to_comment_on_different_beta_rejected(test_user, test_route):
    beta_id_1 = await _create_beta(test_user, test_route)
    beta_id_2 = await _create_beta(test_user, test_route)

    parent = await BetaDocsCommentsService.create_comment(
        beta_id_1, CommentCreate(content="On beta 1"), test_user
    )

    with pytest.raises(HTTPException) as exc_info:
        await BetaDocsCommentsService.create_comment(
            beta_id_2, CommentCreate(content="Reply", parent_comment_id=str(parent.id)), test_user
        )
    assert exc_info.value.status_code == 400


async def test_create_comment_missing_parent_404(test_user, test_route):
    beta_id = await _create_beta(test_user, test_route)

    with pytest.raises(HTTPException) as exc_info:
        await BetaDocsCommentsService.create_comment(
            beta_id, CommentCreate(content="Reply", parent_comment_id=str(PydanticObjectId())), test_user
        )
    assert exc_info.value.status_code == 404


async def test_create_comment_beta_not_found():
    with pytest.raises(HTTPException) as exc_info:
        await BetaDocsCommentsService.create_comment(
            str(PydanticObjectId()), CommentCreate(content="hi"), None
        )
    assert exc_info.value.status_code == 404


async def test_list_comments_ascending_order(test_user, test_route):
    beta_id = await _create_beta(test_user, test_route)

    first = await BetaDocsCommentsService.create_comment(beta_id, CommentCreate(content="First"), test_user)
    second = await BetaDocsCommentsService.create_comment(beta_id, CommentCreate(content="Second"), test_user)

    comments = await BetaDocsCommentsService.list_comments(beta_id)
    assert [c.id for c in comments] == [first.id, second.id]


async def test_delete_comment_as_author(test_user, test_route):
    beta_id = await _create_beta(test_user, test_route)
    comment = await BetaDocsCommentsService.create_comment(beta_id, CommentCreate(content="Mine"), test_user)

    await BetaDocsCommentsService.delete_comment(beta_id, str(comment.id), test_user)

    refreshed = await BetaComment.get(comment.id)
    assert refreshed.is_deleted is True

    beta = await BetaDocument.get(beta_id)
    assert beta.comments_count == 0


async def test_delete_comment_cascades_to_replies(test_user, other_user, test_route):
    beta_id = await _create_beta(test_user, test_route)
    parent = await BetaDocsCommentsService.create_comment(beta_id, CommentCreate(content="Parent"), test_user)
    reply = await BetaDocsCommentsService.create_comment(
        beta_id, CommentCreate(content="Reply", parent_comment_id=str(parent.id)), other_user
    )
    grandchild = await BetaDocsCommentsService.create_comment(
        beta_id, CommentCreate(content="Grandchild", parent_comment_id=str(reply.id)), test_user
    )

    await BetaDocsCommentsService.delete_comment(beta_id, str(parent.id), test_user)

    # Deleted comments are never listed again, and cascading to descendants means the
    # reply and grandchild don't become unreachable orphans either.
    comments = await BetaDocsCommentsService.list_comments(beta_id)
    assert comments == []

    for deleted_id in (parent.id, reply.id, grandchild.id):
        refreshed = await BetaComment.get(deleted_id)
        assert refreshed.is_deleted is True

    beta = await BetaDocument.get(beta_id)
    assert beta.comments_count == 0


async def test_delete_comment_as_non_author_forbidden(test_user, other_user, test_route):
    beta_id = await _create_beta(test_user, test_route)
    comment = await BetaDocsCommentsService.create_comment(beta_id, CommentCreate(content="Mine"), test_user)

    with pytest.raises(HTTPException) as exc_info:
        await BetaDocsCommentsService.delete_comment(beta_id, str(comment.id), other_user)
    assert exc_info.value.status_code == 403


async def test_delete_comment_as_superuser_allowed(test_user, test_superuser, test_route):
    beta_id = await _create_beta(test_user, test_route)
    comment = await BetaDocsCommentsService.create_comment(beta_id, CommentCreate(content="Mine"), test_user)

    await BetaDocsCommentsService.delete_comment(beta_id, str(comment.id), test_superuser)

    refreshed = await BetaComment.get(comment.id)
    assert refreshed.is_deleted is True


async def test_delete_comment_wrong_beta_404(test_user, test_route):
    beta_id_1 = await _create_beta(test_user, test_route)
    beta_id_2 = await _create_beta(test_user, test_route)
    comment = await BetaDocsCommentsService.create_comment(beta_id_1, CommentCreate(content="Mine"), test_user)

    with pytest.raises(HTTPException) as exc_info:
        await BetaDocsCommentsService.delete_comment(beta_id_2, str(comment.id), test_user)
    assert exc_info.value.status_code == 404


async def test_delete_beta_cascades_comments(test_user, test_route):
    beta_id = await _create_beta(test_user, test_route)
    await BetaDocsCommentsService.create_comment(beta_id, CommentCreate(content="One"), test_user)
    await BetaDocsCommentsService.create_comment(beta_id, CommentCreate(content="Two"), test_user)

    await BetaDocsCoreService.delete_beta(beta_id, test_user)

    remaining = await BetaComment.find({"beta_id": PydanticObjectId(beta_id)}).count()
    assert remaining == 0
