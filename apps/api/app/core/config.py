from functools import lru_cache
from typing import Literal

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
