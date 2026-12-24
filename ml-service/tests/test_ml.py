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


def test_service_key_required_when_configured(monkeypatch):
    monkeypatch.setenv("ML_SERVICE_SECRET", "top-secret")
    res = client.post("/api/ml/dynamic-pricing", json={"basePrice": 150})
    assert res.status_code == 401

    ok = client.post(
        "/api/ml/dynamic-pricing",
        json={"basePrice": 150},
        headers={"X-ML-Service-Key": "top-secret"},
    )
    assert ok.status_code == 200

    health_res = client.get("/health")
    assert health_res.status_code == 200


def test_production_without_secret_fails_closed(monkeypatch):
    monkeypatch.delenv("ML_SERVICE_SECRET", raising=False)
    monkeypatch.setenv("APP_ENV", "production")
    res = client.post("/api/ml/dynamic-pricing", json={"basePrice": 150})
    assert res.status_code == 503


def test_rejects_invalid_and_oversized_inputs():
    for bad_body in [
        {"basePrice": -10},
        {"basePrice": "nan"},
        {"basePrice": "inf"},
        {"basePrice": "not-a-number"},
        {"occupancyRate": 1.5},
        {"leadDays": -1},
        ["not-an-object"],
    ]:
        res = client.post("/api/ml/dynamic-pricing", json=bad_body)
        assert res.status_code == 400

    too_many = [{"id": str(i), "rating": 4.0, "amenities": []} for i in range(101)]
    res = client.post("/api/ml/recommendations", json={"candidates": too_many})
    assert res.status_code == 400

    bad_item = client.post("/api/ml/recommendations", json={"candidates": ["not-a-dict"]})
    assert bad_item.status_code == 400
