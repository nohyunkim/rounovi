from functools import lru_cache
from typing import Literal
from urllib.parse import urlparse

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    app_name: str = "ROUNOVI API"
    environment: Literal["local", "test", "production"] = "local"
    cors_origins: str = "http://localhost:5173"
    database_url: str | None = None
    tour_api_service_key: str | None = None
    tour_api_base_url: str = "https://apis.data.go.kr/B551011/KorService2"
    tour_api_mobile_app: str = "ROUNOVI"
    supabase_url: str | None = None

    @field_validator("supabase_url")
    @classmethod
    def validate_supabase_url(cls, value: str | None) -> str | None:
        if value is None:
            return None
        parsed = urlparse(value.strip())
        if (
            parsed.scheme != "https"
            or not parsed.hostname
            or not parsed.hostname.endswith(".supabase.co")
            or parsed.path not in ("", "/")
            or parsed.query
            or parsed.fragment
        ):
            raise ValueError("SUPABASE_URL must be an HTTPS Supabase project URL")
        return value.rstrip("/")

    @property
    def allowed_origins(self) -> list[str]:
        origins = [origin.strip().rstrip("/") for origin in self.cors_origins.split(",")]
        result = [origin for origin in origins if origin]
        if "*" in result:
            raise ValueError("CORS_ORIGINS cannot contain a wildcard")
        return result


@lru_cache

def get_settings() -> Settings:
    return Settings()
