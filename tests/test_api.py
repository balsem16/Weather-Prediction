"""Integration tests for the FastAPI backend (uses the saved models)."""

import pandas as pd
import pytest
from fastapi.testclient import TestClient

from backend.api import app


@pytest.fixture(scope="module")
def client():
    return TestClient(app)


def test_health(client):
    response = client.get("/api/health")

    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "healthy"
    assert body["dataset_loaded"] is True


def test_next_day_prediction(client):
    response = client.get("/api/prediction/next-day")

    assert response.status_code == 200
    body = response.json()

    assert -10 < body["temperature"] < 50
    assert 0 <= body["rain_probability"] <= 1
    assert isinstance(body["rain"], bool)

    last = pd.Timestamp(body["last_observation_date"])
    target = pd.Timestamp(body["prediction_date"])
    assert target == last + pd.Timedelta(days=1)


def test_custom_prediction(client):
    payload = {
        "tavg": 14, "tmin": 10, "tmax": 18,
        "prcp": 5, "wspd": 20, "pres": 1005, "rhum": 90,
    }
    response = client.post("/api/prediction/custom", json=payload)

    assert response.status_code == 200
    body = response.json()
    assert body["prediction_mode"] == "custom_simulation"
    assert 0 <= body["rain_probability"] <= 1


def test_custom_prediction_rejects_inconsistent_temperatures(client):
    payload = {
        "tavg": 40, "tmin": 10, "tmax": 18,
        "prcp": 0, "wspd": 10, "pres": 1013,
    }
    response = client.post("/api/prediction/custom", json=payload)

    assert response.status_code == 422


def test_custom_prediction_rejects_out_of_range_values(client):
    payload = {
        "tavg": 14, "tmin": 10, "tmax": 18,
        "prcp": -1, "wspd": 10, "pres": 1013,
    }
    response = client.post("/api/prediction/custom", json=payload)

    assert response.status_code == 422


def test_metrics(client):
    response = client.get("/api/metrics")

    assert response.status_code == 200
    body = response.json()

    temperature = body["temperature"]
    rain = body["rain"]

    assert temperature["mae"] < temperature["baseline_mae"]
    assert 0.5 < rain["roc_auc"] <= 1
    assert 0 <= rain["f1"] <= 1

    cm = rain["confusion_matrix"]
    assert sum(cm.values()) == rain["test_samples"]
