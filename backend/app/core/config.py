from functools import lru_cache
from typing import Optional
from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict
from fastapi_users import fastapi_users


class Settings(BaseSettings):
    """Application settings loaded from environment and optional .env file."""

    model_config = SettingsConfigDict(
        env_file=(".env", "../.env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = Field(default="Flash It API", description="Application name")
    mongo_user: str = Field(default="flashit", description="MongoDB username")
    mongo_password: str = Field(default="flashitpassword", description="MongoDB password")
    mongo_host: str = Field(default="mongodb", description="MongoDB host")
    mongo_port: int = Field(default=27017, ge=1, le=65535, description="MongoDB port")
    mongo_db: str = Field(default="flashit", description="MongoDB database name")
    
    redis_url: str = Field(default="redis://redis:6379", description="Redis connection URL")

    auth_secret: str = Field(default="secretkey", description="Auth secret")
    
    google_client_id: str = Field(default="mock_google_client_id", description="Google OAuth Client ID")
    google_client_secret: str = Field(default="mock_google_client_secret", description="Google OAuth Client Secret")
    
    resend_api_key: str = Field(default="re_dummy_key", description="Resend API Key")

    frontend_url: str = Field(default="http://localhost:3000", description="Frontend URL")
    api_base_url: str = Field(default="http://localhost:8000", description="API base URL")

    # S3 Storage Configuration
    s3_endpoint_url: str = Field(default="http://minio:9000")
    s3_access_key: str = Field(default="flashit_admin")
    s3_secret_key: str = Field(default="flashit_password")
    s3_bucket_name: str = Field(default="flashit-media")
    s3_region: str = Field(default="us-east-1")
    s3_public_url: str = Field(default="http://localhost:9000")
    s3_max_image_width: int = Field(default=1920, description="Max width of uploaded images in pixels")
    s3_max_aspect_ratio: float = Field(default=5.0, description="Max aspect ratio of uploaded images")
    s3_max_file_size_mb: int = Field(default=10, description="Max allowed file size for image uploads in MB")

    sentry_dsn: Optional[str] = Field(default=None, description="Sentry DSN for error monitoring")

    @property
    def environment(self) -> str:
        return "production" if self.api_base_url.startswith("https://") else "development"

    @property
    def mongo_uri(self) -> str:
        return (
            f"mongodb://{self.mongo_user}:{self.mongo_password}"
            f"@{self.mongo_host}:{self.mongo_port}/?authSource=admin"
        )


@lru_cache
def get_settings() -> Settings:
    return Settings()
