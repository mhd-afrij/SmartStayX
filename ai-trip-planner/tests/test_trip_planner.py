from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)


def test_health():
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json()["service"] == "ai-trip-planner"


def test_generate_trip_plan():
    res = client.post(
        "/api/v1/trip-planner/generate",
        json={
            "destination": "Colombo",
            "check_in": "2026-12-20",
            "check_out": "2026-12-22",
            "guests": 2,
            "interests": ["beach", "food"],
        },
    )
    assert res.status_code == 200
    data = res.json()
    assert data["destination"] == "Colombo"
    assert data["days"] == 2
    assert len(data["itinerary"]) == 4
