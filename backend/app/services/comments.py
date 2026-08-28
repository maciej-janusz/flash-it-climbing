from typing import Type

from beanie import Document, PydanticObjectId
from fastapi import HTTPException

from app.models.users import UserDocument
from app.schemas.comments import CommentCreate
from app.services.utils import validate_id


class GenericCommentsService:
    """Create/list/delete (+ cascading soft-delete of reply subtrees) shared by every
    {domain}Comment model — the only per-domain knowledge is the model/parent classes
    and the FK field name, injected via subclass class-attributes (see
    BetaDocsCommentsService / ToposCommentsService)."""

    comment_model: Type[Document]
    parent_model: Type[Document]
    parent_field: str
    not_found_label: str

    @classmethod
    async def create_comment(cls, parent_id: str, payload: CommentCreate, user: UserDocument):
        parent_oid = validate_id(parent_id)
        parent = await cls.parent_model.get(parent_oid)
        if not parent:
            raise HTTPException(status_code=404, detail=f"{cls.not_found_label} not found")

        parent_comment_oid = None
        if payload.parent_comment_id:
            parent_comment_oid = validate_id(payload.parent_comment_id)
            parent_comment = await cls.comment_model.get(parent_comment_oid)
            if not parent_comment:
                raise HTTPException(status_code=404, detail="Parent comment not found")
            if getattr(parent_comment, cls.parent_field) != parent_oid:
                raise HTTPException(
                    status_code=400,
                    detail=f"Parent comment belongs to a different {cls.not_found_label.lower()}",
                )

        comment = cls.comment_model(**{
            cls.parent_field: parent_oid,
            "parent_comment_id": parent_comment_oid,
            "author_id": user.id,
            "author_name": user.full_name,
            "author_picture": user.picture,
            "content": payload.content,
        })
        await comment.insert()

        await parent.update({"$inc": {"comments_count": 1}})
        return comment

    @classmethod
    async def list_comments(cls, parent_id: str):
        parent_oid = validate_id(parent_id)
        parent = await cls.parent_model.get(parent_oid)
        if not parent:
            raise HTTPException(status_code=404, detail=f"{cls.not_found_label} not found")

        return await cls.comment_model.find(
            {cls.parent_field: parent_oid, "is_deleted": False}
        ).sort("created_at").to_list()

    @classmethod
    async def delete_comment(cls, parent_id: str, comment_id: str, user: UserDocument) -> None:
        parent_oid = validate_id(parent_id)
        comment_oid = validate_id(comment_id)

        comment = await cls.comment_model.get(comment_oid)
        if not comment or getattr(comment, cls.parent_field) != parent_oid:
            raise HTTPException(status_code=404, detail="Comment not found")

        if comment.author_id != user.id and not getattr(user, "is_superuser", False):
            raise HTTPException(status_code=403, detail="Not authorized")

        # Deleted comments are excluded from list_comments entirely, so a reply left
        # dangling under a deleted parent would become unreachable rather than merely
        # orphaned. Cascade the delete down the whole reply subtree instead.
        to_delete_ids: list[PydanticObjectId] = [comment.id]
        frontier = [comment.id]
        while frontier:
            children = await cls.comment_model.find(
                {cls.parent_field: parent_oid, "parent_comment_id": {"$in": frontier}}
            ).to_list()
            frontier = [child.id for child in children]
            to_delete_ids.extend(frontier)

        result = await cls.comment_model.get_motor_collection().update_many(
            {"_id": {"$in": to_delete_ids}, "is_deleted": False},
            {"$set": {"is_deleted": True}},
        )

        parent = await cls.parent_model.get(parent_oid)
        if parent and result.modified_count:
            await parent.update({"$inc": {"comments_count": -result.modified_count}})
