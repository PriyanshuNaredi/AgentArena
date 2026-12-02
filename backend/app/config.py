"""All runtime settings, read from environment variables or backend/.env."""
from typing import Literal

from pydantic import Field, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    llm_provider: Literal["openai", "glm", "mock"] = "openai"
    llm_api_key: str = ""
    llm_base_url: str = "https://coarena.ai/api/v1"
    llm_model: str = "deepseek-v4-1-flash-1017"
    llm_max_concurrency: int = Field(default=2, ge=1)
    glm_thinking: Literal["enabled", "disabled"] = "enabled"
    glm_reasoning_effort: str = "high"
    llm_max_tokens: int = 8192
    llm_timeout_seconds: float = 120
    llm_max_retries: int = 2

    data_dir: str = "data"
    api_token: str = ""  # if set, every /api request needs "Authorization: Bearer <token>"
    max_concurrent_runs: int = 4
    max_rounds: int = 5
    max_judgements: int = 10
    runs_per_minute: int = 10

    @model_validator(mode="after")
    def require_key(self):
        # Fail at startup, not in the middle of a user's first run.
        if self.llm_provider != "mock" and not self.llm_api_key:
            raise ValueError("LLM_API_KEY is required (or set LLM_PROVIDER=mock)")
        return self
