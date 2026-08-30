from datetime import timedelta
from app.core.time import utcnow
from fastapi import Depends, Request, HTTPException, status
from fastapi_users import BaseUserManager
from fastapi_users_db_beanie import BeanieUserDatabase
from app.core.config import get_settings
from app.models.users import UserDocument, OAuthAccount, UserNameHistory
from beanie import PydanticObjectId
from typing import Optional, Union
import httpx
from fastapi_users import exceptions, schemas
import re
import secrets
from app.services.email import EmailService
from app.models.betadocs import BetaDocument
from app.models.topos import TopoDocument
import time

class UserManager(BaseUserManager[UserDocument, PydanticObjectId]):
    settings = get_settings()
    reset_password_token_secret = settings.auth_secret
    verification_token_secret = settings.auth_secret

    def parse_id(self, value: any) -> PydanticObjectId:
        if isinstance(value, PydanticObjectId):
            return value
        return PydanticObjectId(value)

    async def on_after_register(self, user: UserDocument, request: Optional[Request] = None):
        if not user.is_verified:
            await self.request_verify(user, request)

    async def on_after_request_verify(self, user: UserDocument, token: str, request: Optional[Request] = None):
        await EmailService.send_verification_email(user.email, token, self.settings.frontend_url)

    async def on_after_verify(self, user: UserDocument, request: Optional[Request] = None):
        await user.update({"$set": {"is_verified": True}})

    async def validate_password(
        self, password: str, user: Union[schemas.UC, UserDocument]
    ) -> None:
        if len(password) < 8:
            raise exceptions.InvalidPasswordException(reason="At least 8 characters required")
        if not re.search(r"[A-Z]", password):
            raise exceptions.InvalidPasswordException(reason="At least 1 uppercase letter required")
        if not re.search(r"[a-z]", password):
            raise exceptions.InvalidPasswordException(reason="At least 1 lowercase letter required")
        if not re.search(r"\d", password):
            raise exceptions.InvalidPasswordException(reason="At least 1 digit required")

    async def on_after_forgot_password(
        self, user: UserDocument, token: str, request: Optional[Request] = None
    ):
        await EmailService.send_reset_password_email(user.email, token, self.settings.frontend_url)

    async def update(
        self,
        user_update: any,
        user: UserDocument,
        safe: bool = False,
        request: Optional[Request] = None,
    ) -> UserDocument:
        update_dict = user_update.create_update_dict() if safe else user_update.create_update_dict_superuser()

        new_full_name = update_dict.get("full_name")
        full_name_changed = new_full_name is not None and new_full_name != user.full_name

        if full_name_changed:
            cutoff = utcnow() - timedelta(days=30)
            recent_changes = await UserNameHistory.find(
                UserNameHistory.user_id == user.id,
                UserNameHistory.changed_at >= cutoff
            ).count()

            if recent_changes >= 3:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="You can only change your name 3 times per month."
                )

            if request is not None and hasattr(request, "state"):
                request.state.old_full_name = user.full_name

        return await super().update(user_update, user, safe=safe, request=request)

    async def on_after_update(
        self,
        user: UserDocument,
        update_dict: dict[str, any],
        request: Optional[Request] = None,
    ):
        old_full_name = getattr(request.state, "old_full_name", None) if request and hasattr(request, "state") else None

        if "full_name" in update_dict and update_dict["full_name"] != old_full_name:
            await UserNameHistory(
                user_id=user.id,
                old_full_name=old_full_name,
                new_full_name=user.full_name,
                changed_at=utcnow()
            ).insert()

        if "full_name" in update_dict or "picture" in update_dict:
            await BetaDocument.find(BetaDocument.author_id == user.id).update(
                {"$set": {"author_name": user.full_name, "author_picture": user.picture}}
            )
            await TopoDocument.find(TopoDocument.author_id == user.id).update(
                {"$set": {"author_name": user.full_name, "author_picture": user.picture}}
            )

    async def oauth_callback(
        self,
        oauth_name: str,
        access_token: str,
        account_id: str,
        account_email: str,
        expires_at: int | None = None,
        refresh_token: str | None = None,
        request: Request | None = None,
        *,
        associate_by_email: bool = False,
        is_verified_by_default: bool = False,
    ) -> UserDocument:
        
        async with httpx.AsyncClient() as client:
            response = await client.get(
                "https://www.googleapis.com/oauth2/v3/userinfo",
                headers={"Authorization": f"Bearer {access_token}"}
            )
            profile_data = response.json() if response.status_code == 200 else {}

        user = None
        try:
            user = await self.user_db.get_by_oauth_account(oauth_name, account_id)
        except exceptions.UserNotExists:
            user = None

        if user is None and associate_by_email:
            try:
                user = await self.get_by_email(account_email)
            except exceptions.UserNotExists:
                user = None

        oauth_account_dict = {
            "oauth_name": oauth_name,
            "access_token": access_token,
            "account_id": account_id,
            "account_email": account_email,
            "expires_at": expires_at,
            "refresh_token": refresh_token,
        }

        if user is None:
            random_password = secrets.token_urlsafe(32)
            hashed_password = self.password_helper.hash(random_password)
            
            given = profile_data.get("given_name") or ""
            family = profile_data.get("family_name") or ""
            user_dict = {
                "email": account_email,
                "full_name": f"{given} {family}".strip() or None,
                "hashed_password": hashed_password,
                "picture": profile_data.get("picture"),
                "is_active": True,
                "is_verified": is_verified_by_default,
                "oauth_accounts": [oauth_account_dict],
            }
            return await self.user_db.create(user_dict)
        
        found_oauth = False
        for i, existing_oauth in enumerate(user.oauth_accounts):
            if existing_oauth.oauth_name == oauth_name and existing_oauth.account_id == account_id:
                user.oauth_accounts[i].access_token = access_token
                user.oauth_accounts[i].refresh_token = refresh_token
                found_oauth = True
                break
        
        if not found_oauth:
            user.oauth_accounts.append(OAuthAccount(**oauth_account_dict))

        update_fields = {"oauth_accounts": [oa.model_dump() for oa in user.oauth_accounts]}
        if not user.full_name:
            given = profile_data.get("given_name") or ""
            family = profile_data.get("family_name") or ""
            update_fields["full_name"] = f"{given} {family}".strip() or None
        if not user.picture: update_fields["picture"] = profile_data.get("picture")

        await user.update({"$set": update_fields})
        return user

    async def delete(self, user: UserDocument, request: Optional[Request] = None) -> None:
        timestamp = int(time.time())
        anonymized_email = f"deleted_{user.id}_{timestamp}@example.com"
        
        if user.picture and "googleusercontent.com" not in user.picture:
            try:
                from app.services.storage import StorageService
                await StorageService.delete_file(user.picture)
            except Exception:
                pass

        await user.update({
            "$set": {
                "email": anonymized_email,
                "hashed_password": "",
                "full_name": "deleted",
                "picture": None,
                "oauth_accounts": [],
                "is_active": False,
                "deleted_at": utcnow(),
                # Profile/preferences carry climbing history and body data — clear them
                # along with everything else on delete, not just the identity fields.
                "height": None,
                "gender": None,
                "birth_year": None,
                "sport_level": {"os": None, "rp": None, "flash": None},
                "boulder_level": {"flash": None, "rp": None},
                "route_preferences": [],
                "is_profile_completed": False,
            }
        })
        
        await self.on_after_delete(user, request)

    async def on_after_delete(self, user: UserDocument, request: Optional[Request] = None):
        await TopoDocument.find(TopoDocument.author_id == user.id).update({
            "$set": {
                "author_picture": None, 
                "author_name": "deleted user"
            }
        })
        
        await BetaDocument.find(BetaDocument.author_id == user.id).update({
            "$set": {
                "author_picture": None, 
                "author_name": "deleted user"
            }
        })

async def get_user_db():
    yield BeanieUserDatabase(UserDocument, OAuthAccount)

async def get_user_manager(user_db=Depends(get_user_db)):
    yield UserManager(user_db)