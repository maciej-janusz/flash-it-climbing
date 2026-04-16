from typing import Optional, List, Literal, Annotated, Union

from pymongo import IndexModel
from beanie import Link, PydanticObjectId
from pydantic import Field
from app.models.utils import BaseDocument
from app.schemas.betadocs import BetaItem


class BetaItemDocument(BaseDocument, BetaItem):
    class Settings:
        name = "betaitems"
        is_root = True

class BetaDocument(BaseDocument):
    name: str = Field(..., min_length=2, max_length=64, description="Name of the document")
    items: List[Link[BetaItemDocument]] = Field([], description="items for this document")
    route_id: PydanticObjectId = Field(..., description="ID of the associated route")

    class Settings:
        name = "betadocs"
        indexes = [
            IndexModel(
                [
                    ("author_id", 1), 
                ]
            ),
            IndexModel(
                [
                    ("route_id", 1), 
                ]
            ),
            IndexModel(
                [
                    ("route_id", 1), 
                    ("name", 1)
                ],
                unique = True
            )
        ]