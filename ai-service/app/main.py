"""FastAPI entry point for the SmartStayX AI hotel assistant."""

from __future__ import annotations

import logging
from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, Header, HTTPException, Request
from fastapi.responses import JSONResponse

from app.agents.hotel_agent import run_agent
from app.config.settings import get_settings
from app.schemas.chat import ChatRequest, ChatResponse, HealthResponse
from app.utils.errors import AppError

logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")
logger = logging.getLogger("smartstayx.ai")


@asynccontextmanager
async def lifespan(_: FastAPI):
    settings = get_settings()
    if not settings.gemini_configured:
        logger.error(
            "GEMINI_API_KEY (and GEMINI_MODEL) is missing. /health will report degraded "
            "and every chat request will be refused until ai-service/.env is filled in."
        )
    if not settings.ai_service_secret:
        logger.warning(
            "AI_SERVICE_SECRET is empty: the service accepts unauthenticated callers. "
            "Set it in both ai-service/.env and backend/.env before sharing this machine."
        )
    logger.info("Backend source of truth: %s", settings.backend_base_url)
    yield


app = FastAPI(title="SmartStayX AI Service", version="1.0.0", lifespan=lifespan)


def require_service_key(x_ai_service_key: str | None = Header(default=None)) -> None:
    """Constant-time check of the shared secret. Disabled only when no secret is set."""
    import secrets

    settings = get_settings()
    expected = settings.ai_service_secret
    if not expected:
        # Fail closed outside local development; an empty secret must never open the service.
        if settings.app_env.strip().lower() in {"production", "prod", "staging"}:
            raise HTTPException(status_code=503, detail="AI service is not configured")
        return
    if not x_ai_service_key or not secrets.compare_digest(x_ai_service_key, expected):
        raise HTTPException(status_code=401, detail="Invalid AI service key")


@app.exception_handler(AppError)
async def app_error_handler(_: Request, exc: AppError) -> JSONResponse:
    return JSONResponse(
        status_code=exc.status_code,
        content={"success": False, "detail": exc.user_message},
    )


@app.get("/health", response_model=HealthResponse)
async def health() -> HealthResponse:
    settings = get_settings()
    return HealthResponse(
        status="ok" if settings.gemini_configured else "degraded",
        gemini_configured=settings.gemini_configured,
        model=settings.gemini_model,
        backend_url=settings.backend_base_url,
        max_tool_calls=settings.max_tool_calls,
    )


@app.get("/api/v1/ping", dependencies=[Depends(require_service_key)])
async def ping() -> dict[str, bool]:
    """Authenticated liveness probe the backend can use before sending real traffic."""
    return {"success": True}


@app.post("/api/v1/chat", response_model=ChatResponse, dependencies=[Depends(require_service_key)])
async def chat(request: ChatRequest) -> ChatResponse:
    """One concierge turn. Conversation persistence stays in the Express backend."""
    logger.info("chat: locale=%s chars=%d history=%d", request.locale, len(request.message), len(request.history))
    answer = await run_agent(request)
    return ChatResponse(
        answer=answer,
        conversation_id=request.conversation_id,
        language=request.locale,
    )


from app.travel.router import router as travel_router  # noqa: E402

app.include_router(travel_router)

