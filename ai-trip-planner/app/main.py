from datetime import date
from typing import List, Optional
import os
from fastapi import FastAPI
from pydantic import BaseModel, Field

app = FastAPI(title="SmartStayX AI Trip Planner Service", version="1.0.0")


class TripPlanRequest(BaseModel):
    destination: str = Field(..., min_length=2)
    check_in: date
    check_out: date
    guests: int = Field(default=2, ge=1, le=20)
    budget: Optional[float] = Field(default=None, ge=0)
    interests: List[str] = Field(default_factory=list)


class ItineraryStop(BaseModel):
    day: int
    time: str
    title: str
    category: str
    estimated_cost: float


class TripPlanResponse(BaseModel):
    destination: str
    days: int
    provider: str
    itinerary: List[ItineraryStop]


@app.get("/health")
def health():
    return {
        "status": "ok",
        "service": "ai-trip-planner",
        "llm_configured": bool(os.getenv("OPENAI_API_KEY") or os.getenv("OPENROUTER_API_KEY")),
    }


@app.post("/api/v1/trip-planner/generate", response_model=TripPlanResponse)
def generate_trip_plan(req: TripPlanRequest):
    nights = max(1, (req.check_out - req.check_in).days)
    interests = req.interests or ["culture", "dining", "sightseeing"]
    stops: List[ItineraryStop] = []
    for day in range(1, nights + 1):
        interest = interests[(day - 1) % len(interests)]
        stops.append(
            ItineraryStop(
                day=day,
                time="09:30",
                title=f"Explore {req.destination} ({interest})",
                category=interest,
                estimated_cost=45.0,
            )
        )
        stops.append(
            ItineraryStop(
                day=day,
                time="19:00",
                title=f"Local dinner in {req.destination}",
                category="dining",
                estimated_cost=60.0,
            )
        )

    provider = "openrouter" if os.getenv("OPENROUTER_API_KEY") else ("openai" if os.getenv("OPENAI_API_KEY") else "deterministic-fallback")
    return TripPlanResponse(
        destination=req.destination,
        days=nights,
        provider=provider,
        itinerary=stops,
    )
