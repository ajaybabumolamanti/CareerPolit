from functools import lru_cache
from typing import List

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    APP_NAME: str = "JobSphere AI"
    APP_ENV: str = "development"
    SECRET_KEY: str = "dev-only-jobsphere-ai-secret-key-change-in-production"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 120
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7
    FRONTEND_URL: str = "http://localhost:3000"
    CORS_ORIGINS: str = "http://localhost:3000,http://127.0.0.1:3000"

    DATABASE_URL: str = "sqlite:///./jobsphere.db"
    REDIS_URL: str = ""

    LLM_API_KEY: str = ""
    LLM_BASE_URL: str = "https://api.openai.com/v1"
    LLM_MODEL: str = "gpt-4o-mini"

    GOOGLE_CLIENT_ID: str = ""

    ADZUNA_APP_ID: str = ""
    ADZUNA_APP_KEY: str = ""
    JSEARCH_RAPIDAPI_KEY: str = ""
    JOOBLE_API_KEY: str = ""
    CRON_SECRET: str = ""

    CODE_EXECUTION_API_URL: str = "https://emkc.org/api/v2/piston"
    CODE_EXECUTION_TIMEOUT_SECONDS: int = 12

    SMTP_HOST: str = ""
    SMTP_PORT: int = 587
    SMTP_USER: str = ""
    SMTP_PASSWORD: str = ""
    SMTP_FROM_EMAIL: str = "noreply@jobsphere.ai"

    ENABLE_SCHEDULER: bool = True
    JOB_AGGREGATION_INTERVAL_HOURS: int = 6

    @property
    def cors_origins_list(self) -> List[str]:
        return [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()

