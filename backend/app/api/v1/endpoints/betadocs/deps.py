from app.auth.auth_config import fastapi_users

current_active_user = fastapi_users.current_user(active=True)
current_active_user_optional = fastapi_users.current_user(active=True, optional=True)
current_active_verified_user = fastapi_users.current_user(active=True, verified=True)

