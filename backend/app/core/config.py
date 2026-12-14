from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Server configuration loaded from environment variables."""

    app_env: str = "development"
    port: int = 8000
    allowed_origins: str = "http://localhost:5173,http://127.0.0.1:5173"

    # Firebase Admin configuration (server-only)
    firebase_project_id: str = ""
    google_application_credentials: str = ""

    # AI & Speech Service Providers (server-only)
    gemini_api_key: str = ""
    gemini_model: str = "gemini-3.5-flash-lite"
    openai_api_key: str = ""
    openai_model: str = "gpt-4o-mini"
    openai_whisper_model: str = "whisper-1"
    azure_speech_key: str = ""
    azure_speech_region: str = ""

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    @property
    def allowed_origins_list(self) -> list[str]:
        return [origin.strip() for origin in self.allowed_origins.split(",") if origin.strip()]

    @property
    def is_firebase_credentials_configured(self) -> bool:
        if self.google_application_credentials:
            return Path(self.google_application_credentials).is_file()
        return False

    @property
    def is_gemini_configured(self) -> bool:
        return bool(self.gemini_api_key.strip())

    @property
    def is_openai_configured(self) -> bool:
        return bool(self.openai_api_key.strip())

    @property
    def is_llm_configured(self) -> bool:
        return self.is_gemini_configured or self.is_openai_configured

    @property
    def is_stt_configured(self) -> bool:
        return self.is_openai_configured or self.is_gemini_configured

    @property
    def is_azure_speech_configured(self) -> bool:
        return bool(self.azure_speech_key.strip() and self.azure_speech_region.strip())


settings = Settings()
