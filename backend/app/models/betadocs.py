from typing import List

from pymongo import IndexModel
from beanie import PydanticObjectId
from pydantic import Field
from app.models.utils import BaseDocument
from app.schemas.betadocs import BetaItem

class BetaDocument(BaseDocument):
    name: str = Field(..., min_length=2, max_length=64, description="Name of the document")
    items: List[BetaItem] = Field([], description="items for this document")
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