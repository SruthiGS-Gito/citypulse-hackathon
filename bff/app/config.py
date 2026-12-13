"""Settings, read from environment variables (and the repo-root .env file if present).

Secrets are SecretStr, so they never appear in repr() or logs. hide_input_in_errors stops
pydantic from echoing a bad value back in a validation error message.
"""

from __future__ import annotations

from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic import SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict

REPO_ROOT = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=REPO_ROOT / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
        hide_input_in_errors=True,
    )

    # Postgres
    postgres_host: str = "127.0.0.1"
    postgres_port: int = 5432
    postgres_user: str = "citypass"
    postgres_password: SecretStr = SecretStr("")
    postgres_db: str = "citypass"

    # MongoDB
    mongo_host: str = "127.0.0.1"
    mongo_port: int = 27017
    mongo_root_user: str = "citypass"
    mongo_root_password: SecretStr = SecretStr("")
    mongo_db: str = "citypass"

    # Redis
    redis_host: str = "127.0.0.1"
    redis_port: int = 6379
    redis_password: SecretStr = SecretStr("")

    # Security
    qr_signing_secret: SecretStr = SecretStr("")
    gate_api_key: SecretStr = SecretStr("")
    qr_ttl_seconds: int = 60
    # Demo tools (POST /api/v1/demo/rush). Turn off outside a demo: DEMO_TOOLS=false
    demo_tools: bool = True
    # Prometheus HTTP API, read by GET /api/v1/system/alerts (demo screen only)
    prometheus_url: str = "http://127.0.0.1:9090"

    # Browser dev server (Expo web) runs on another port, so allow it explicitly. No wildcard.
    cors_origins: str = "http://localhost:8081,http://127.0.0.1:8081"

    # Crowd-data sources (app/sources, D34). Comma list of: simulator, partner_api, visitor_report.
    # partner_api and visitor_report are placeholders (contract only) and refuse to ingest.
    crowd_sources: str = "simulator"

    # Content source: "mongo" (default) or "file" (seed JSON; for tests/CI without Mongo)
    content_source: Literal["mongo", "file"] = "mongo"

    def require_secrets(self) -> None:
        """Fail fast with a message that names the variable but never shows its value."""
        weak = {"", "change-me"}
        for name in ("qr_signing_secret", "gate_api_key"):
            value = getattr(self, name).get_secret_value()
            if value in weak or len(value) < 32:
                raise RuntimeError(
                    f"{name.upper()} is missing or too short (need >= 32 chars) in .env"
                )


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()
