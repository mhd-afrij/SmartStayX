"""Pydantic request and response schemas for /ai/travel endpoints."""

from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, Field


class AttractionInput(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    address: str = Field(default="", max_length=300)
    placeId: str = Field(default="", max_length=200)
    category: str = Field(default="attraction", max_length=64)
    categories: list[str] = Field(default_factory=list)
    rating: float = Field(default=0.0, ge=0.0, le=5.0)
    photoUrl: str = Field(default="", max_length=1000)
    lat: float | None = None
    lng: float | None = None
    openingHours: str = Field(default="", max_length=200)
    estimatedCost: float = Field(default=0.0, ge=0.0)
    currency: str = Field(default="USD", max_length=8)
    estimatedVisitDuration: int = Field(default=90, ge=15, le=480)
    externalSource: str = Field(default="google", max_length=32)
    verificationStatus: Literal["verified", "estimated", "unknown"] = "estimated"


class ItineraryActivity(BaseModel):
    day: int = Field(ge=1)
    date: str = ""
    order: int = Field(default=0, ge=0)
    type: str = "attraction"
    title: str
    address: str = ""
    placeId: str = ""
    rating: float = 0.0
    photoUrl: str = ""
    lat: float | None = None
    lng: float | None = None
    slot: str = "morning"
    time: str = "09:00"
    durationMinutes: int = 90
    estimatedCost: float = 0.0
    currency: str = "USD"
    transportMode: str = "drive"
    travelDistanceKm: float = 0.0
    travelDurationMinutes: int = 0
    openingHours: str = ""
    notes: str = ""
    externalSource: str = "google"
    verificationStatus: Literal["verified", "estimated", "unknown"] = "estimated"


class BudgetBreakdown(BaseModel):
    currency: str = "USD"
    estimatedTotal: float = 0.0
    verifiedLodgingTotal: float = 0.0
    costPerPerson: float = 0.0
    dailyCost: float = 0.0
    budgetRemaining: float | None = None
    isEstimate: bool = True
    categories: dict[str, float] = Field(default_factory=dict)


class TravelGenerateRequest(BaseModel):
    destination: str = Field(min_length=1, max_length=120)
    start_date: str = ""
    end_date: str = ""
    days: int = Field(default=3, ge=1, le=14)
    adults: int = Field(default=2, ge=1, le=20)
    children: int = Field(default=0, ge=0, le=20)
    interests: list[str] = Field(default_factory=list, max_length=12)
    travel_style: str = Field(default="balanced", max_length=32)
    transport_preference: str = Field(default="drive", max_length=32)
    budget_total: float = Field(default=0.0, ge=0.0)
    currency: str = Field(default="USD", max_length=8)
    verified_lodging_total: float = Field(default=0.0, ge=0.0)
    hotel_name: str = Field(default="", max_length=200)
    hotel_lat: float | None = None
    hotel_lng: float | None = None
    locale: str = Field(default="en", max_length=8)
    attractions: list[AttractionInput] = Field(default_factory=list)


class TravelItineraryResponse(BaseModel):
    destination: str
    days: int
    travel_style: str
    items: list[ItineraryActivity]
    budget: BudgetBreakdown
    conflicts: list[str] = Field(default_factory=list)
    warnings: list[str] = Field(default_factory=list)


class TravelValidateRequest(BaseModel):
    items: list[dict[str, Any]] = Field(default_factory=list, max_length=100)


class ScheduleValidationResponse(BaseModel):
    valid: bool
    conflicts: list[str] = Field(default_factory=list)
    warnings: list[str] = Field(default_factory=list)


class TravelOptimizeRequest(BaseModel):
    items: list[dict[str, Any]] = Field(default_factory=list, max_length=100)
    hotel_lat: float | None = None
    hotel_lng: float | None = None
    transport_preference: str = Field(default="drive", max_length=32)


class TravelOptimizeResponse(BaseModel):
    items: list[ItineraryActivity]
    total_distance_km: float = 0.0


class TravelRecommendationsRequest(BaseModel):
    destination: str = Field(min_length=1, max_length=120)
    interests: list[str] = Field(default_factory=list)
    budget_total: float = Field(default=0.0, ge=0.0)
    currency: str = Field(default="USD", max_length=8)
    attractions: list[AttractionInput] = Field(default_factory=list)


class TravelRecommendationsResponse(BaseModel):
    destination: str
    recommendations: list[AttractionInput]


class TravelAssistantRequest(BaseModel):
    message: str = Field(min_length=1, max_length=1000)
    trip_id: str = Field(default="", max_length=120)
    destination: str = Field(default="", max_length=120)
    items: list[dict[str, Any]] = Field(default_factory=list, max_length=100)
    interests: list[str] = Field(default_factory=list)
    budget_total: float = Field(default=0.0, ge=0.0)
    currency: str = Field(default="USD", max_length=8)
    hotel_lat: float | None = None
    hotel_lng: float | None = None
    attractions: list[AttractionInput] = Field(default_factory=list)
    locale: str = Field(default="en", max_length=8)


class TravelAssistantResponse(BaseModel):
    reply: str
    action: Literal[
        "none",
        "relax_day",
        "reorder_day",
        "add_activity",
        "replace_activity",
        "reduce_cost",
        "explain_route",
    ] = "none"
    target_day: int | None = None
    mutated: bool = False
    requires_confirmation: bool = False
    updated_items: list[ItineraryActivity] | None = None
    budget: BudgetBreakdown | None = None
