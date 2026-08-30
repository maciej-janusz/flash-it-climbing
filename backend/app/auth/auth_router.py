import logging

from fastapi import APIRouter, Depends, Request, Response, status, UploadFile, File, HTTPException
from fastapi_users import exceptions
from httpx_oauth.clients.google import GoogleOAuth2
from app.auth.auth_config import auth_backend, fastapi_users
from app.core.config import get_settings
from app.schemas.users import UserRead, UserCreate, UserUpdate, UserPublicRead
from app.auth.user_manager import get_user_manager, UserManager
from app.schemas.utils import PyObjectId
from app.services.storage import StorageService
from app.models.users import UserDocument
from app.models.betadocs import BetaDocument
from app.models.topos import TopoDocument

logger = logging.getLogger(__name__)

router = APIRouter()
settings = get_settings()

current_active_user = fastapi_users.current_user(active=True)
current_user = fastapi_users.current_user()

google_oauth_client = GoogleOAuth2(
    settings.google_client_id,
    settings.google_client_secret,
)

# JWT Auth router
router.include_router(
    fastapi_users.get_auth_router(auth_backend),
    prefix="/jwt",
    tags=["auth"],
)

# Registration router
router.include_router(
    fastapi_users.get_register_router(UserRead, UserCreate),
    tags=["auth"],
)

# Verify router
router.include_router(
    fastapi_users.get_verify_router(UserRead),
    tags=["auth"],
)

# Reset password router
router.include_router(
    fastapi_users.get_reset_password_router(),
    tags=["auth"],
)

@router.post("/resend-verification", tags=["auth"])
async def resend_verification(
    request: Request,
    user: UserDocument = Depends(current_user),
    user_manager: UserManager = Depends(get_user_manager),
):
    if user.is_verified:
        return {"is_verified": True, "is_active": user.is_active}

    if not user.is_active:
        return {"is_verified": False, "is_active": False}

    await user_manager.request_verify(user, request)
    return {"is_verified": False, "is_active": True}


@router.post("/users/me/avatar", tags=["users"])
async def upload_avatar(
    file: UploadFile = File(...),
    user: UserDocument = Depends(current_active_user)
):
        
    url, width, height = await StorageService.upload_image(file, folder="avatars")
    
    if user.picture and "googleusercontent.com" not in user.picture:
        try:
            await StorageService.delete_file(user.picture)
        except Exception as e:
            logger.warning("Could not remove previous avatar %s: %s", user.picture, e)

    user.picture = url
    await user.save()
    
    await BetaDocument.find(BetaDocument.author_id == user.id).update(
        {"$set": {"author_picture": url}}
    )
    await TopoDocument.find(TopoDocument.author_id == user.id).update(
        {"$set": {"author_picture": url}}
    )
    
    return {"picture": url}

@router.delete("/users/me/avatar", tags=["users"])
async def delete_avatar(user: UserDocument = Depends(current_active_user)):
    if user.picture:
        if "googleusercontent.com" not in user.picture:
            try:
                await StorageService.delete_file(user.picture)
            except Exception as e:
                logger.warning("Could not remove avatar %s: %s", user.picture, e)
        user.picture = None
        await user.save()
        
        await BetaDocument.find(BetaDocument.author_id == user.id).update(
            {"$set": {"author_picture": None}}
        )
        await TopoDocument.find(TopoDocument.author_id == user.id).update(
            {"$set": {"author_picture": None}}
        )
        
    return {"status": "ok"}

@router.delete("/users/me", tags=["users"], status_code=status.HTTP_204_NO_CONTENT)
async def delete_current_user(
    request: Request,
    user: UserDocument = Depends(current_active_user),
    user_manager = Depends(get_user_manager)
):
    await user_manager.delete(user, request=request)
    response = Response(status_code=status.HTTP_204_NO_CONTENT)
    response.delete_cookie(
        key="flashit_token",
        secure=settings.api_base_url.startswith("https://"),
        samesite="lax",
    )
    return response

@router.get("/users/public/{user_id}", tags=["users"], response_model=UserPublicRead)
async def get_public_user(
    user_id: PyObjectId,
    user_manager = Depends(get_user_manager)
):
    try:
        user = await user_manager.get(user_id)
    except exceptions.UserNotExists:
        raise HTTPException(status_code=404, detail="USER_NOT_FOUND")

    if not user.is_active:
        raise HTTPException(status_code=404, detail="USER_NOT_FOUND")
    return UserPublicRead(
        id=user.id,
        full_name=user.full_name,
        picture=user.picture,
        height=user.height,
        gender=user.gender,
        birth_year=user.birth_year,
        sport_level=user.sport_level,
        boulder_level=user.boulder_level,
        route_preferences=user.route_preferences,
        created_at=user.id.generation_time,
    )

router.include_router(
    fastapi_users.get_users_router(UserRead, UserUpdate),
    prefix="/users",
    tags=["users"],
)



# Google OAuth router
router.include_router(
    fastapi_users.get_oauth_router(
        google_oauth_client,
        auth_backend,
        settings.auth_secret,
        associate_by_email=True,
        is_verified_by_default=True,
        redirect_url= f"{settings.frontend_url}/auth/oauth-callback",
        csrf_token_cookie_secure=settings.api_base_url.startswith("https://"),
        csrf_token_cookie_samesite="lax",
    ),
    prefix="/google",
    tags=["auth"],
)
