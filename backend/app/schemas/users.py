from datetime import datetime
from typing import Optional
from pydantic import EmailStr, Field, field_validator
from fastapi_users import schemas
from app.schemas.utils import Hidden, BasicModel, PyObjectId, TagSlug, MAX_TAGS_PER_FIELD
import re

class SportLevelDict(BasicModel):
    os: Optional[str] = None
    rp: Optional[str] = None
    flash: Optional[str] = None

class BoulderLevelDict(BasicModel):
    flash: Optional[str] = None
    rp: Optional[str] = None

class BaseUser(BasicModel):
    full_name: str

class UserCreate(schemas.BaseUserCreate, BaseUser):
    full_name: str = Field(..., min_length=2)
    email: EmailStr
    password: str = Field(..., min_length=8)
    
    is_active: Hidden[bool] = True
    is_superuser: Hidden[bool] = False
    is_verified: Hidden[bool] = False

    @field_validator("password")
    @classmethod
    def password_strength(cls, v: str) -> str:
        if not re.search(r"[A-Z]", v):
            raise ValueError("At least 1 uppercase letter required")
        if not re.search(r"[a-z]", v):
            raise ValueError("At least 1 lowercase letter required")
        if not re.search(r"\d", v):
            raise ValueError("At least 1 digit required")
        return v

class UserRead(schemas.BaseUser[PyObjectId], BaseUser):
    picture: Optional[str] = Field(None)
    height: Optional[int] = Field(None, description="Height in cm")
    gender: Optional[str] = Field(None)
    birth_year: Optional[int] = Field(None, description="Birth year")
    sport_level: Optional[SportLevelDict] = Field(default_factory=SportLevelDict)
    boulder_level: Optional[BoulderLevelDict] = Field(default_factory=BoulderLevelDict)
    route_preferences: list[TagSlug] = Field(default_factory=list)
    is_profile_completed: bool = Field(False)

class UserPublicRead(BaseUser):
    id: PyObjectId
    picture: Optional[str] = Field(None)
    height: Optional[int] = Field(None, description="Height in cm")
    gender: Optional[str] = Field(None)
    birth_year: Optional[int] = Field(None, description="Birth year")
    sport_level: Optional[SportLevelDict] = Field(default_factory=SportLevelDict)
    boulder_level: Optional[BoulderLevelDict] = Field(default_factory=BoulderLevelDict)
    route_preferences: list[TagSlug] = Field(default_factory=list)
    created_at: Optional[datetime] = Field(None, description="Account creation date")

class UserUpdate(schemas.BaseUserUpdate):
    full_name: Optional[str] = Field(None, min_length=2)
    height: Optional[int] = Field(None, ge=50, le=250, description="Height in cm")
    gender: Optional[str] = Field(None, pattern="^(male|female)$")
    birth_year: Optional[int] = Field(None, ge=1900, le=2100, description="Birth year")
    sport_level: Optional[SportLevelDict] = Field(None)
    boulder_level: Optional[BoulderLevelDict] = Field(None)
    route_preferences: Optional[list[TagSlug]] = Field(None, max_length=MAX_TAGS_PER_FIELD)
    is_profile_completed: Optional[bool] = Field(None)