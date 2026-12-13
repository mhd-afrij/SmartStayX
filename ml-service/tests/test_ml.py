from app import app

client = app.test_client()


def test_health():
    res = client.get("/health")
    assert res.status_code == 200
    assert res.get_json()["service"] == "ml-service"


def test_dynamic_pricing():
    res = client.post("/api/ml/dynamic-pricing", json={"basePrice": 200, "occupancyRate": 0.85, "leadDays": 2})
    assert res.status_code == 200
    data = res.get_json()
    assert data["suggestedPrice"] == 270.0


def test_recommendations():
    res = client.post(
        "/api/ml/recommendations",
        json={
            "amenities": ["Pool", "Spa"],
            "candidates": [
                {"id": "1", "rating": 4.2, "amenities": ["Wifi"]},
                {"id": "2", "rating": 4.5, "amenities": ["Pool", "Spa"]},
            ],
        },
    )
    assert res.status_code == 200
    recs = res.get_json()["recommendations"]
    assert recs[0]["id"] == "2"
