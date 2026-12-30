"""Service settings, loaded once from environment variables or .env."""

from functools import lru_cache

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    # extra="ignore" lets the same .env hold values other services use.
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    gemini_api_key: str = ""
    gemini_model: str = "gemini-3.5-flash"
    gemini_temperature: float = Field(default=0.3, ge=0.0, le=2.0)
    gemini_max_output_tokens: int = Field(default=800, ge=64, le=8192)

    backend_api_url: str = "http://localhost:3000/api"
    # Vercel automatically injects these on deployments; used if BACKEND_API_URL isn't set.
    vercel_project_production_url: str = ""
    vercel_url: str = ""
    ai_service_port: int = Field(default=8000, ge=1, le=65535)
    ai_service_secret: str = ""
    # "production" makes a missing AI_SERVICE_SECRET a hard failure instead of an open service.
    app_env: str = "development"
    request_timeout: float = Field(default=60.0, gt=0)

    max_tool_calls: int = Field(default=4, ge=1, le=8)

    # Optional MongoDB memory & RAG persistence (graceful in-memory fallback when empty)
    mongodb_uri: str = ""
    chatbot_db_name: str = "SmartStayX_Chatbot"
    rag_top_k: int = Field(default=3, ge=1, le=10)
    session_ttl_hours: int = Field(default=24, ge=1, le=720)
    mcp_http_auth_token: str = ""

    @property
    def backend_base_url(self) -> str:
        configured = self.backend_api_url.rstrip("/")
        if configured != "http://localhost:3000/api":
            return configured
        vercel_host = (self.vercel_project_production_url or self.vercel_url).strip().rstrip("/")
        if vercel_host:
            origin = vercel_host if vercel_host.startswith("http") else f"https://{vercel_host}"
            return f"{origin}/api"
        return configured

    @property
    def gemini_configured(self) -> bool:
        """A key alone is not enough: the client needs a model name too."""
        return bool(self.gemini_api_key.strip() and self.gemini_model.strip())


@lru_cache
def get_settings() -> Settings:
    return Settings()


def needs_gemini_key(settings: Settings | None = None) -> bool:
    return not (settings or get_settings()).gemini_configured
