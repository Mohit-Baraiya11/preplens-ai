from functools import lru_cache
from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "PrepLens AI"
    database_url: str = Field(..., min_length=1)

    @field_validator("database_url")
    @classmethod
    def require_postgresql(cls, value: str) -> str:
        url = value.strip()
        if url.startswith("postgres://"):
            url = url.replace("postgres://", "postgresql://", 1)
        if not url.startswith(("postgresql://", "postgresql+psycopg2://")):
            raise ValueError("DATABASE_URL must be a PostgreSQL connection URL")
        return url

    jwt_secret: str = "dev-insecure-secret-change-in-production"
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 60 * 24 * 7  # 7 days

    bey_api_key: str = ""
    bey_avatar_id: str = ""
    bey_base_url: str = "https://api.bey.dev"

    groq_api_key: str = ""
    groq_models: str = "openai/gpt-oss-120b,openai/gpt-oss-20b"

    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"

    demo_max_seconds: int = 180
    full_interview_max_seconds: int = 900
    max_resume_size_mb: int = 5
    demo_rate_limit_per_hour: int = 6

    @property
    def cors_origin_list(self) -> list[str]:
        origins = [o.strip() for o in self.cors_origins.split(",") if o.strip()]
        return origins or ["http://localhost:5173"]

    @property
    def groq_model_list(self) -> list[str]:
        return [m.strip() for m in self.groq_models.split(",") if m.strip()]

    @property
    def beyond_presence_configured(self) -> bool:
        return bool(self.bey_api_key.strip() and self.bey_avatar_id.strip())

    @property
    def groq_configured(self) -> bool:
        return bool(self.groq_api_key.strip())


@lru_cache()
def get_settings() -> Settings:
    return Settings()
