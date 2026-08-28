from fastapi import HTTPException
from app.models.betadocs import BetaDocument
from app.models.comments import BetaComment
from app.models.users import UserDocument
from app.schemas.comments import CommentCreate
from app.services.utils import validate_id


class BetaDocsCommentsService:
    @staticmethod
    async def create_comment(beta_id: str, payload: CommentCreate, user: UserDocument) -> BetaComment:
        beta_oid = validate_id(beta_id)
        beta = await BetaDocument.get(beta_oid)
        if not beta:
            raise HTTPException(status_code=404, detail="Beta not found")

        parent_oid = None
        if payload.parent_comment_id:
            parent_oid = validate_id(payload.parent_comment_id)
            parent = await BetaComment.get(parent_oid)
            if not parent:
                raise HTTPException(status_code=404, detail="Parent comment not found")
            if parent.beta_id != beta_oid:
                raise HTTPException(status_code=400, detail="Parent comment belongs to a different beta")

        comment = BetaComment(
            beta_id=beta_oid,
            parent_comment_id=parent_oid,
            author_id=user.id,
            author_name=user.full_name,
            author_picture=user.picture,
            content=payload.content,
        )
        await comment.insert()

        await beta.update({"$inc": {"comments_count": 1}})
        return comment

    @staticmethod
    async def list_comments(beta_id: str) -> list[BetaComment]:
        beta_oid = validate_id(beta_id)
        beta = await BetaDocument.get(beta_oid)
        if not beta:
            raise HTTPException(status_code=404, detail="Beta not found")

        return await BetaComment.find({"beta_id": beta_oid, "is_deleted": False}).sort("created_at").to_list()

    @staticmethod
    async def delete_comment(beta_id: str, comment_id: str, user: UserDocument) -> None:
        beta_oid = validate_id(beta_id)
        comment_oid = validate_id(comment_id)

        comment = await BetaComment.get(comment_oid)
        if not comment or comment.beta_id != beta_oid:
            raise HTTPException(status_code=404, detail="Comment not found")

        if comment.author_id != user.id and not getattr(user, "is_superuser", False):
            raise HTTPException(status_code=403, detail="Not authorized")

        # Deleted comments are excluded from list_comments entirely, so a reply left
        # dangling under a deleted parent would become unreachable rather than merely
        # orphaned. Cascade the delete down the whole reply subtree instead.
        to_delete_ids = [comment.id]
        frontier = [comment.id]
        while frontier:
            children = await BetaComment.find(
                {"beta_id": beta_oid, "parent_comment_id": {"$in": frontier}}
            ).to_list()
            frontier = [child.id for child in children]
            to_delete_ids.extend(frontier)

        result = await BetaComment.get_motor_collection().update_many(
            {"_id": {"$in": to_delete_ids}, "is_deleted": False},
            {"$set": {"is_deleted": True}},
        )

        beta = await BetaDocument.get(beta_oid)
        if beta and result.modified_count:
            await beta.update({"$inc": {"comments_count": -result.modified_count}})
