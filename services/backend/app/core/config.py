"""Application configuration loaded from environment variables."""

from __future__ import annotations

from functools import lru_cache
from pathlib import Path

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict

# Resolve repo root `.env` if running from services/backend or repo root.
_REPO_ROOT_ENV = Path(__file__).resolve().parents[4] / ".env"


class Settings(BaseSettings):
    """Typed environment settings for the CropDoctor AI backend."""

    model_config = SettingsConfigDict(
        env_file=(".env", str(_REPO_ROOT_ENV)),
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    # Application
    app_name: str = "CropDoctor AI API"
    app_version: str = "0.1.0"
    app_env: str = "development"
    log_level: str = "INFO"
    api_v1_prefix: str = "/api/v1"
    default_language: str = "en"
    supported_languages: str = "en,hi,mr"

    # Server & Production Hardening (Phase 7.4.1)
    backend_host: str = "0.0.0.0"
    backend_port: int = 8000
    cors_allowed_origins: str = (
        "http://localhost:3000,http://localhost:3001,http://localhost:3002"
    )
    trusted_hosts: str = "*"
    enable_api_docs: bool | None = None
    rate_limit_per_minute: int = Field(default=60, ge=1, le=10000)
    redis_url: str | None = None
    rate_limit_fail_open: bool = True

    # Supabase Auth & Storage (NEVER expose service_role_key to clients)
    supabase_url: str | None = None
    supabase_anon_key: str | None = None
    supabase_service_role_key: str | None = None
    supabase_jwt_secret: str | None = None
    supabase_jwt_audience: str = "authenticated"
    supabase_storage_bucket_scans: str = "crop-scans-private"
    supabase_storage_bucket_public: str = "public-assets"

    # AI / Upload limits
    max_upload_size_mb: int = Field(default=5, ge=1, le=20)
    allowed_image_types: str = "image/jpeg,image/png,image/webp"
    ai_confidence_threshold: float = Field(default=0.70, ge=0.0, le=1.0)
    ai_model_dir: str | None = None

    # Database
    database_url: str | None = None

    # Transactional Email / SMTP (SERVER-SIDE ONLY — never expose to clients)
    smtp_host: str | None = None
    smtp_port: int = Field(default=587, ge=1, le=65535)
    smtp_username: str | None = None
    smtp_password: str | None = None
    smtp_from_email: str | None = None
    smtp_use_tls: bool = True
    contact_admin_email: str | None = None

    @property
    def is_email_configured(self) -> bool:
        return bool(
            self.smtp_host
            and self.smtp_host.strip()
            and self.smtp_from_email
            and self.smtp_from_email.strip()
            and self.contact_admin_email
            and self.contact_admin_email.strip()
        )

    @property
    def allowed_image_types_list(self) -> list[str]:
        return [m.strip().lower() for m in self.allowed_image_types.split(",") if m.strip()]

    @property
    def cors_origins_list(self) -> list[str]:
        origins = [
            origin.strip()
            for origin in self.cors_allowed_origins.split(",")
            if origin.strip()
        ]
        if self.app_env.lower() == "production":
            for origin in origins:
                if origin == "*" or not origin.lower().startswith("https://"):
                    raise ValueError(
                        "Production CORS_ALLOWED_ORIGINS must use explicit HTTPS origins (no '*')."
                    )
        return origins

    @property
    def trusted_hosts_list(self) -> list[str]:
        return [h.strip() for h in self.trusted_hosts.split(",") if h.strip()]

    @property
    def should_expose_api_docs(self) -> bool:
        if self.enable_api_docs is not None:
            return self.enable_api_docs
        return self.app_env.lower() != "production"

    @property
    def supported_languages_list(self) -> list[str]:
        return [lang.strip() for lang in self.supported_languages.split(",") if lang.strip()]

    @property
    def is_database_configured(self) -> bool:
        return bool(self.database_url and self.database_url.strip())

    @property
    def is_supabase_auth_configured(self) -> bool:
        has_jwt_secret = bool(self.supabase_jwt_secret and self.supabase_jwt_secret.strip())
        has_remote_auth = bool(
            self.supabase_url
            and self.supabase_url.strip()
            and self.supabase_anon_key
            and self.supabase_anon_key.strip()
        )
        return has_jwt_secret or has_remote_auth


@lru_cache
def get_settings() -> Settings:
    """Return cached application settings instance."""
    return Settings()
