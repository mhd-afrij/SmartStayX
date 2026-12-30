from app import app
from training.train_models import train_all

client = app.test_client()


def test_health_reports_models():
    res = client.get("/health")
    assert res.status_code == 200
    body = res.get_json()
    assert body["service"] == "ml-service"
    assert set(body["models"]) == {"dynamicPricing", "cancellationRisk", "demandForecast"}


def test_training_pipeline_outputs_metrics(tmp_path):
    metrics = train_all(output_dir=tmp_path)
    assert metrics["dynamic_pricing"]["mae"] < 0.1
    assert metrics["cancellation_risk"]["roc_auc"] > 0.75
    assert metrics["demand_forecast"]["mae"] < 0.1


def test_dynamic_pricing_bounded_and_responsive():
    low = client.post("/api/ml/dynamic-pricing", json={"basePrice": 200, "occupancyRate": 0.15, "leadDays": 45}).get_json()
    high = client.post("/api/ml/dynamic-pricing", json={"basePrice": 200, "occupancyRate": 0.92, "leadDays": 1, "dayOfWeek": 5}).get_json()
    assert high["suggestedPrice"] > low["suggestedPrice"]
    assert 0.75 <= low["multiplier"] <= 1.65
    assert 0.75 <= high["multiplier"] <= 1.65


def test_recommendations_tfidf_and_collab_boost():
    res = client.post(
        "/api/ml/recommendations",
        json={
            "amenities": ["Pool", "Spa", "Ocean View"],
            "targetBudget": 220,
            "candidates": [
                {"id": "1", "rating": 4.2, "pricePerNight": 400, "amenities": ["Wifi"]},
                {"id": "2", "rating": 4.6, "pricePerNight": 210, "amenities": ["Pool", "Spa", "Ocean View"], "collabMatch": True},
            ],
        },
    )
    assert res.status_code == 200
    recs = res.get_json()["recommendations"]
    assert recs[0]["id"] == "2"
    assert recs[0]["amenitySimilarity"] > recs[1]["amenitySimilarity"]


def test_cancellation_risk_distinguishes_paid_vs_unpaid_far_lead():
    low_risk = client.post(
        "/api/ml/cancellation-risk",
        json={"leadDays": 2, "nights": 2, "isPaid": True, "paymentMethod": "card", "guests": 2, "pricePerNight": 150, "priorCancellations": 0},
    ).get_json()
    high_risk = client.post(
        "/api/ml/cancellation-risk",
        json={"leadDays": 90, "nights": 6, "isPaid": False, "paymentMethod": "cash", "guests": 2, "pricePerNight": 300, "priorCancellations": 2},
    ).get_json()
    assert low_risk["riskLevel"] in {"Low", "Medium", "High"}
    assert high_risk["riskScore"] > low_risk["riskScore"]


def test_demand_forecast_returns_horizon_days():
    res = client.post(
        "/api/ml/demand-forecast",
        json={"hotelId": "hotel-1", "recentOccupancy": 0.65, "avgNightlyRate": 200, "horizonDays": 7, "totalRooms": 20, "startDate": "2026-12-26"},
    )
    assert res.status_code == 200
    body = res.get_json()
    assert body["hotelId"] == "hotel-1"
    assert len(body["forecast"]) == 7
    assert all(0.05 <= row["predictedOccupancy"] <= 0.98 for row in body["forecast"])


def test_service_key_required_when_configured(monkeypatch):
    monkeypatch.setenv("ML_SERVICE_SECRET", "top-secret")
    assert client.post("/api/ml/dynamic-pricing", json={"basePrice": 150}).status_code == 401
    assert client.post("/api/ml/cancellation-risk", json={"leadDays": 5}).status_code == 401
    assert client.post("/api/ml/demand-forecast", json={"recentOccupancy": 0.5}).status_code == 401

    ok = client.post(
        "/api/ml/dynamic-pricing",
        json={"basePrice": 150},
        headers={"X-ML-Service-Key": "top-secret"},
    )
    assert ok.status_code == 200
    assert client.get("/health").status_code == 200


def test_production_without_secret_fails_closed(monkeypatch):
    monkeypatch.delenv("ML_SERVICE_SECRET", raising=False)
    monkeypatch.setenv("APP_ENV", "production")
    assert client.post("/api/ml/dynamic-pricing", json={"basePrice": 150}).status_code == 503
    assert client.post("/api/ml/cancellation-risk", json={"leadDays": 5}).status_code == 503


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
        assert client.post("/api/ml/dynamic-pricing", json=bad_body).status_code == 400

    assert client.post("/api/ml/demand-forecast", json={"horizonDays": 60}).status_code == 400
    assert client.post("/api/ml/demand-forecast", json={"startDate": "bad-date"}).status_code == 400
    assert client.post("/api/ml/cancellation-risk", json={"leadDays": -5}).status_code == 400

    too_many = [{"id": str(i), "rating": 4.0, "amenities": []} for i in range(101)]
    assert client.post("/api/ml/recommendations", json={"candidates": too_many}).status_code == 400
    assert client.post("/api/ml/recommendations", json={"candidates": ["not-a-dict"]}).status_code == 400
