from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings loaded from environment variables (or .env)."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    GEMINI_API_KEY: str = ""
    GEMINI_MODEL: str = ""
    GEMINI_MODEL_EVAL: str = ""

    DATABASE_URL: str = "postgresql+psycopg://pupil:pupil@db:5432/pupil"
    CORS_ORIGINS: str = "http://localhost:5173"

    MAX_USER_MESSAGE_CHARS: int = 2000
    MAX_SOURCE_TEXT_CHARS: int = 6000
    RATE_LIMIT_PER_MINUTE: int = 30
    MAX_FILES_PER_SESSION: int = 5
    MAX_FILE_MB: int = 15
    MAX_MATERIAL_CHARS_PER_FILE: int = 30000
    MAX_MATERIAL_CHARS_TOTAL: int = 60000

    @property
    def cors_origins_list(self) -> list[str]:
        """Parse comma-separated CORS_ORIGINS into a clean list."""
        return [origin.strip() for origin in self.CORS_ORIGINS.split(",") if origin.strip()]

    @property
    def eval_model(self) -> str:
        """Use GEMINI_MODEL_EVAL if set, otherwise fall back to GEMINI_MODEL."""
        return self.GEMINI_MODEL_EVAL.strip() or self.GEMINI_MODEL.strip()


settings = Settings()
