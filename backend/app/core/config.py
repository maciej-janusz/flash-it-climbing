from functools import lru_cache
from typing import List, Optional
from pydantic import Field, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

INSECURE_DEFAULTS = {"secretkey", "generate_your_own_secret_key_here", "", "changeme"}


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
    session_lifetime_seconds: int = Field(
        default=604800, ge=300, description="How long a login lasts, in seconds (default 7 days)"
    )
    
    google_client_id: str = Field(default="mock_google_client_id", description="Google OAuth Client ID")
    google_client_secret: str = Field(default="mock_google_client_secret", description="Google OAuth Client Secret")
    
    resend_api_key: str = Field(default="re_dummy_key", description="Resend API Key")
    email_from: str = Field(
        default="Flash It <onboarding@resend.dev>",
        description="'From' header for outgoing emails. Resend's sandbox address "
        "(onboarding@resend.dev) only delivers to the Resend account's own email — "
        "switch this to an address on a domain verified in Resend to email real users.",
    )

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
    def is_production(self) -> bool:
        return self.environment == "production"

    @property
    def cors_origins(self) -> List[str]:
        """Origins allowed to send credentialed requests.
        """
        if self.is_production:
            return [self.frontend_url]
        return list(
            dict.fromkeys([self.frontend_url, "http://localhost:3000", "http://127.0.0.1:3000"])
        )

    @property
    def mongo_uri(self) -> str:
        return (
            f"mongodb://{self.mongo_user}:{self.mongo_password}"
            f"@{self.mongo_host}:{self.mongo_port}/?authSource=admin"
        )

    @model_validator(mode="after")
    def reject_insecure_production_config(self) -> "Settings":
        """Fail fast rather than booting a production instance with dev placeholders."""
        if not self.is_production:
            return self

        problems = []
        if self.auth_secret in INSECURE_DEFAULTS:
            problems.append("AUTH_SECRET is unset or still the example value")
        if not self.frontend_url.startswith("https://"):
            problems.append("FRONTEND_URL must be an https:// URL in production")
        if self.mongo_password in INSECURE_DEFAULTS or self.mongo_password == "flashitpassword":
            problems.append("MONGO_PASSWORD is still a default value")
        if self.s3_secret_key in INSECURE_DEFAULTS or self.s3_secret_key == "flashit_password":
            problems.append("S3_SECRET_KEY is still a default value")

        if problems:
            raise ValueError(
                "Refusing to start with an insecure production configuration: "
                + "; ".join(problems)
            )
        return self


@lru_cache
def get_settings() -> Settings:
    return Settings()
