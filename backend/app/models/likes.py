from datetime import datetime
from app.core.time import utcnow
from beanie import Document, PydanticObjectId
from pymongo import IndexModel
from pydantic import Field

class BetaLike(Document):
    user_id: PydanticObjectId = Field(..., description="ID of the user who liked the beta")
    beta_id: PydanticObjectId = Field(..., description="ID of the liked beta")
    created_at: datetime = Field(default_factory=utcnow)

    class Settings:
        name = "beta_likes"
        indexes = [
            IndexModel([("user_id", 1)]), 
            IndexModel([("beta_id", 1)]),
            IndexModel([("user_id", 1), ("beta_id", 1)], unique=True)
        ]

class TopoLike(Document):
    user_id: PydanticObjectId = Field(..., description="ID of the user who liked the topo")
    topo_id: PydanticObjectId = Field(..., description="ID of the liked topo")
    created_at: datetime = Field(default_factory=utcnow)

    class Settings:
        name = "topo_likes"
        indexes = [
            IndexModel([("user_id", 1)]), 
            IndexModel([("topo_id", 1)]),
            IndexModel([("user_id", 1), ("topo_id", 1)], unique=True)
        ]
