from functools import lru_cache

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_name: str = "GEO Agent API"
    app_env: str = "development"
    api_prefix: str = "/api"
    cors_origins: list[str] = ["http://localhost:5173", "http://127.0.0.1:5173"]

    openai_api_key: str | None = None
    openai_model: str = "gpt-4o-mini"
    mock_openai: bool = Field(
        default=False,
        description="MOCK_OPENAI: skip OpenAI/Tavily/Perplexity; return canned report JSON.",
    )

    tavily_api_key: str | None = None
    tavily_max_results: int = 5

    perplexity_api_key: str | None = None
    perplexity_model: str = "sonar"

    request_timeout_seconds: float = 45.0
    default_query_count: int = 6

    model_config = SettingsConfigDict(
        env_file=("backend/.env", ".env"),
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()
