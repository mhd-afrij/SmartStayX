"""FastAPI router for /ai/travel/* endpoints."""

from __future__ import annotations

from fastapi import APIRouter, Depends

from app.main import require_service_key
from app.travel.engine import (
    generate_structured_itinerary,
    optimize_itinerary,
    recommend_attractions,
    run_travel_assistant,
    validate_schedule,
)
from app.travel.schemas import (
    ScheduleValidationResponse,
    TravelAssistantRequest,
    TravelAssistantResponse,
    TravelGenerateRequest,
    TravelItineraryResponse,
    TravelOptimizeRequest,
    TravelOptimizeResponse,
    TravelRecommendationsRequest,
    TravelRecommendationsResponse,
    TravelValidateRequest,
)

router = APIRouter(prefix="/ai/travel", tags=["travel"], dependencies=[Depends(require_service_key)])


@router.post("/itinerary/generate", response_model=TravelItineraryResponse)
async def ai_generate_itinerary(request: TravelGenerateRequest) -> TravelItineraryResponse:
    return generate_structured_itinerary(request)


@router.post("/itinerary/validate", response_model=ScheduleValidationResponse)
async def ai_validate_itinerary(request: TravelValidateRequest) -> ScheduleValidationResponse:
    return validate_schedule(request.items)


@router.post("/itinerary/optimize", response_model=TravelOptimizeResponse)
async def ai_optimize_itinerary(request: TravelOptimizeRequest) -> TravelOptimizeResponse:
    return optimize_itinerary(request)


@router.post("/recommendations", response_model=TravelRecommendationsResponse)
async def ai_travel_recommendations(request: TravelRecommendationsRequest) -> TravelRecommendationsResponse:
    return recommend_attractions(request)


@router.post("/assistant/chat", response_model=TravelAssistantResponse)
async def ai_travel_assistant(request: TravelAssistantRequest) -> TravelAssistantResponse:
    return run_travel_assistant(request)
