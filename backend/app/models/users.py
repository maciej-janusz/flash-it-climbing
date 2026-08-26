from datetime import datetime
from app.core.time import utcnow
from typing import List, Optional
from beanie import PydanticObjectId
from beanie import Document
from fastapi_users_db_beanie import BeanieBaseUser, BaseOAuthAccount
from pydantic import Field, BaseModel
from pymongo.collation import Collation

class SportLevel(BaseModel):
    os: Optional[str] = None
    rp: Optional[str] = None
    flash: Optional[str] = None

class BoulderLevel(BaseModel):
    flash: Optional[str] = None
    rp: Optional[str] = None

class OAuthAccount(BaseOAuthAccount):
    pass

class UserDocument(BeanieBaseUser, Document):
    full_name: Optional[str] = Field(default=None, min_length=2)
    
    picture: Optional[str] = None
    oauth_accounts: List[OAuthAccount] = []
    
    height: Optional[int] = Field(default=None, ge=50, le=250, description="Height in cm")
    gender: Optional[str] = Field(default=None, pattern="^(male|female)$")
    birth_year: Optional[int] = Field(default=None, ge=1900, le=2100, description="Birth year")
    sport_level: Optional[SportLevel] = Field(default_factory=SportLevel)
    boulder_level: Optional[BoulderLevel] = Field(default_factory=BoulderLevel)
    route_preferences: List[str] = Field(default_factory=list, description="Tag slugs")
    is_profile_completed: bool = False
    deleted_at: Optional[datetime] = None

    class Settings:
        name = "users"
        email_collation = Collation("en", strength=2)


class UserNameHistory(Document):
    user_id: PydanticObjectId
    old_full_name: Optional[str] = None
    new_full_name: Optional[str] = None
    changed_at: datetime = Field(default_factory=utcnow)

    class Settings:
        name = "user_name_history"
        indexes = [
            [("user_id", 1), ("changed_at", -1)]
        ]