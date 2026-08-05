from datetime import datetime, timedelta
from fastapi import Depends, Request, HTTPException, status
from fastapi_users import BaseUserManager
from fastapi_users_db_beanie import BeanieUserDatabase
from app.core.config import get_settings
from app.models.users import UserDocument, OAuthAccount, UserNameHistory
from beanie import PydanticObjectId
from typing import Optional
import httpx
from fastapi_users import exceptions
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

    async def update(
        self,
        user_update: any,
        user: UserDocument,
        safe: bool = False,
        request: Optional[Request] = None,
    ) -> UserDocument:
        update_dict = user_update.create_update_dict() if safe else user_update.create_update_dict_superuser()

        new_first_name = update_dict.get("first_name")
        new_last_name = update_dict.get("last_name")

        first_name_changed = new_first_name is not None and new_first_name != user.first_name
        last_name_changed = new_last_name is not None and new_last_name != user.last_name

        if first_name_changed or last_name_changed:
            cutoff = datetime.utcnow() - timedelta(days=30)
            recent_changes = await UserNameHistory.find(
                UserNameHistory.user_id == user.id,
                UserNameHistory.changed_at >= cutoff
            ).count()

            if recent_changes >= 3:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="You can only change your first and last name 3 times per month."
                )

            if request is not None and hasattr(request, "state"):
                request.state.old_first_name = user.first_name
                request.state.old_last_name = user.last_name

        return await super().update(user_update, user, safe=safe, request=request)

    async def on_after_update(
        self,
        user: UserDocument,
        update_dict: dict[str, any],
        request: Optional[Request] = None,
    ):
        old_first_name = getattr(request.state, "old_first_name", None) if request and hasattr(request, "state") else None
        old_last_name = getattr(request.state, "old_last_name", None) if request and hasattr(request, "state") else None

        first_name_changed = "first_name" in update_dict and update_dict["first_name"] != old_first_name
        last_name_changed = "last_name" in update_dict and update_dict["last_name"] != old_last_name

        if first_name_changed or last_name_changed:
            await UserNameHistory(
                user_id=user.id,
                old_first_name=old_first_name,
                new_first_name=user.first_name,
                old_last_name=old_last_name,
                new_last_name=user.last_name,
                changed_at=datetime.utcnow()
            ).insert()

        if "first_name" in update_dict or "last_name" in update_dict or "picture" in update_dict:
            new_name = f"{user.first_name} {user.last_name}"
            await BetaDocument.find(BetaDocument.author_id == user.id).update(
                {"$set": {"author_name": new_name, "author_picture": user.picture}}
            )
            await TopoDocument.find(TopoDocument.author_id == user.id).update(
                {"$set": {"author_name": new_name, "author_picture": user.picture}}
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
            
            user_dict = {
                "email": account_email,
                "first_name": profile_data.get("given_name"),
                "last_name": profile_data.get("family_name"),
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
        if not user.first_name: update_fields["first_name"] = profile_data.get("given_name")
        if not user.last_name: update_fields["last_name"] = profile_data.get("family_name")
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
                "first_name": "deleted",
                "last_name": str(user.id),
                "picture": None,
                "oauth_accounts": [],
                "is_active": False,
                "deleted_at": datetime.utcnow(),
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