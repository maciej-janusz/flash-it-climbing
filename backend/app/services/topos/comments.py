from fastapi import HTTPException
from app.models.topos import TopoDocument
from app.models.comments import TopoComment
from app.models.users import UserDocument
from app.schemas.comments import CommentCreate
from app.services.utils import validate_id


class ToposCommentsService:
    @staticmethod
    async def create_comment(topo_id: str, payload: CommentCreate, user: UserDocument) -> TopoComment:
        topo_oid = validate_id(topo_id)
        topo = await TopoDocument.get(topo_oid)
        if not topo:
            raise HTTPException(status_code=404, detail="Topo not found")

        parent_oid = None
        if payload.parent_comment_id:
            parent_oid = validate_id(payload.parent_comment_id)
            parent = await TopoComment.get(parent_oid)
            if not parent:
                raise HTTPException(status_code=404, detail="Parent comment not found")
            if parent.topo_id != topo_oid:
                raise HTTPException(status_code=400, detail="Parent comment belongs to a different topo")

        comment = TopoComment(
            topo_id=topo_oid,
            parent_comment_id=parent_oid,
            author_id=user.id,
            author_name=user.full_name,
            author_picture=user.picture,
            content=payload.content,
        )
        await comment.insert()

        await topo.update({"$inc": {"comments_count": 1}})
        return comment

    @staticmethod
    async def list_comments(topo_id: str) -> list[TopoComment]:
        topo_oid = validate_id(topo_id)
        topo = await TopoDocument.get(topo_oid)
        if not topo:
            raise HTTPException(status_code=404, detail="Topo not found")

        return await TopoComment.find({"topo_id": topo_oid, "is_deleted": False}).sort("created_at").to_list()

    @staticmethod
    async def delete_comment(topo_id: str, comment_id: str, user: UserDocument) -> None:
        topo_oid = validate_id(topo_id)
        comment_oid = validate_id(comment_id)

        comment = await TopoComment.get(comment_oid)
        if not comment or comment.topo_id != topo_oid:
            raise HTTPException(status_code=404, detail="Comment not found")

        if comment.author_id != user.id and not getattr(user, "is_superuser", False):
            raise HTTPException(status_code=403, detail="Not authorized")

        # Deleted comments are excluded from list_comments entirely, so a reply left
        # dangling under a deleted parent would become unreachable rather than merely
        # orphaned. Cascade the delete down the whole reply subtree instead.
        to_delete_ids = [comment.id]
        frontier = [comment.id]
        while frontier:
            children = await TopoComment.find(
                {"topo_id": topo_oid, "parent_comment_id": {"$in": frontier}}
            ).to_list()
            frontier = [child.id for child in children]
            to_delete_ids.extend(frontier)

        result = await TopoComment.get_motor_collection().update_many(
            {"_id": {"$in": to_delete_ids}, "is_deleted": False},
            {"$set": {"is_deleted": True}},
        )

        topo = await TopoDocument.get(topo_oid)
        if topo and result.modified_count:
            await topo.update({"$inc": {"comments_count": -result.modified_count}})
