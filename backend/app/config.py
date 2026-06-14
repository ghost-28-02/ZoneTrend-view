"""Application configuration via environment variables / .env file."""
from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    # Database. Swap to PostgreSQL by setting e.g.
    # DATABASE_URL=postgresql+psycopg://user:pass@host:5432/zoneview
    database_url: str = "sqlite:///./zoneview.db"

    # CORS
    cors_origins: str = "http://localhost:3000,http://127.0.0.1:3000"

    # Data provider configuration (API mode)
    provider: str = ""  # polygon | alphavantage | twelvedata | yahoo | custom | "" (CSV mode only)
    provider_api_key: str = ""
    provider_base_url: str = ""  # for custom provider

    # Upload limits
    max_upload_mb: int = 256

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
