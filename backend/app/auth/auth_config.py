from fastapi_users.authentication import AuthenticationBackend, CookieTransport, JWTStrategy
from app.core.config import get_settings
from fastapi_users import FastAPIUsers
from app.models.users import UserDocument
from app.auth.user_manager import get_user_manager
from beanie import PydanticObjectId

cookie_transport = CookieTransport(
    cookie_name="flashit_token",
    cookie_max_age=get_settings().session_lifetime_seconds,
    cookie_secure=get_settings().api_base_url.startswith("https://"),
    cookie_samesite="lax",
)

def get_jwt_strategy() -> JWTStrategy:
    settings = get_settings()
    return JWTStrategy(secret=settings.auth_secret, lifetime_seconds=settings.session_lifetime_seconds)

auth_backend = AuthenticationBackend(
    name="jwt",
    transport=cookie_transport,
    get_strategy=get_jwt_strategy,
)

fastapi_users = FastAPIUsers[UserDocument, PydanticObjectId](get_user_manager, [auth_backend])