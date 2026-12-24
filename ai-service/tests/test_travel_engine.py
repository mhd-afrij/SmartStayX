"""Tests for /ai/travel/* structured itinerary engine, validation, routing, budget, and assistant."""

from __future__ import annotations

from fastapi.testclient import TestClient

from app.config.settings import get_settings
from app.main import app


def _client(monkeypatch):
    monkeypatch.setenv("GEMINI_API_KEY", "test-key")
    monkeypatch.setenv("AI_SERVICE_SECRET", "")
    get_settings.cache_clear()
    return TestClient(app)


SAMPLE_ATTRACTIONS = [
    {"name": "Temple of the Tooth", "category": "culture", "categories": ["culture", "history"], "rating": 4.9, "lat": 7.2936, "lng": 80.6413, "estimatedCost": 2000, "currency": "LKR"},
    {"name": "Peradeniya Botanical Garden", "category": "nature", "categories": ["nature"], "rating": 4.8, "lat": 7.2686, "lng": 80.5967, "estimatedCost": 1500, "currency": "LKR"},
    {"name": "Udawattakele Forest", "category": "nature", "categories": ["nature", "adventure"], "rating": 4.6, "lat": 7.2986, "lng": 80.6422, "estimatedCost": 800, "currency": "LKR"},
]


def test_generate_itinerary_uses_real_attractions_and_computes_lkr_budget(monkeypatch):
    with _client(monkeypatch) as client:
        res = client.post(
            "/ai/travel/itinerary/generate",
            json={
                "destination": "Kandy",
                "start_date": "2026-12-24",
                "days": 2,
                "adults": 2,
                "interests": ["nature", "culture"],
                "travel_style": "balanced",
                "budget_total": 120000,
                "currency": "LKR",
                "hotel_lat": 7.2906,
                "hotel_lng": 80.6337,
                "attractions": SAMPLE_ATTRACTIONS,
            },
        )
    assert res.status_code == 200
    body = res.json()
    assert body["destination"] == "Kandy"
    assert len(body["items"]) == 3
    assert body["budget"]["currency"] == "LKR"
    assert body["budget"]["isEstimate"] is True
    assert body["items"][0]["travelDistanceKm"] >= 0


def test_generate_itinerary_handles_empty_attractions_without_inventing(monkeypatch):
    with _client(monkeypatch) as client:
        res = client.post("/ai/travel/itinerary/generate", json={"destination": "UnknownCity", "days": 2, "attractions": []})
    assert res.status_code == 200
    body = res.json()
    assert body["items"] == []
    assert body["warnings"]


def test_validate_detects_schedule_conflicts(monkeypatch):
    with _client(monkeypatch) as client:
        res = client.post(
            "/ai/travel/itinerary/validate",
            json={
                "items": [
                    {"day": 1, "title": "Stop A", "time": "09:00", "durationMinutes": 120, "lat": 7.29, "lng": 80.64},
                    {"day": 1, "title": "Stop B", "time": "10:00", "durationMinutes": 60, "lat": 7.27, "lng": 80.59},
                ]
            },
        )
    assert res.status_code == 200
    body = res.json()
    assert body["valid"] is False
    assert len(body["conflicts"]) == 1


def test_assistant_relax_and_optimize_mutates_items(monkeypatch):
    with _client(monkeypatch) as client:
        res = client.post(
            "/ai/travel/assistant/chat",
            json={
                "message": "Make Day 1 more relaxing",
                "destination": "Kandy",
                "items": [
                    {"day": 1, "title": "A", "time": "09:00", "durationMinutes": 90},
                    {"day": 1, "title": "B", "time": "11:00", "durationMinutes": 90},
                    {"day": 1, "title": "C", "time": "14:00", "durationMinutes": 90},
                ],
            },
        )
    assert res.status_code == 200
    body = res.json()
    assert body["mutated"] is True
    assert body["action"] == "relax_day"
    assert len(body["updated_items"]) == 2
