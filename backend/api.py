
from pathlib import Path

import numpy as np
import pandas as pd

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field
from fastapi.middleware.cors import CORSMiddleware

from src.models.prediction import (
    read_model_name,
    read_rain_threshold,
    load_models,
    predict_next_day,
)
from src.features.build_features import build_latest_features


# =====================================================
# 1. PROJECT PATHS
# =====================================================

PROJECT_ROOT = Path(__file__).resolve().parents[1]

DATA_PATH = (
    PROJECT_ROOT
    / "data"
    / "processed"
    / "tunis_weather_cleaned.csv"
)

TEMP_MODEL_PATH = (
    PROJECT_ROOT / "models" / "temperature_best_model.joblib"
)

RAIN_MODEL_PATH = (
    PROJECT_ROOT / "models" / "rain_best_model.joblib"
)

TEMP_MODEL_INFO_PATH = (
    PROJECT_ROOT / "models" / "temperature_best_model.txt"
)

RAIN_MODEL_INFO_PATH = (
    PROJECT_ROOT / "models" / "rain_best_model.txt"
)

RAIN_THRESHOLD_PATH = (
    PROJECT_ROOT / "models" / "rain_best_threshold.txt"
)

WEATHER_COLUMNS = [
    "tavg",
    "tmin",
    "tmax",
    "prcp",
    "wspd",
    "pres",
]


# =====================================================
# 2. HELPER FUNCTIONS
# =====================================================

def safe_float(value, default=np.nan):
    try:
        if pd.isna(value):
            return default
        return float(value)
    except (TypeError, ValueError):
        return default


def load_weather_data():
    if not DATA_PATH.exists():
        raise FileNotFoundError(
            f"Weather dataset not found: {DATA_PATH}"
        )

    data = pd.read_csv(
        DATA_PATH,
        index_col="time",
        parse_dates=True,
    )

    if data.empty:
        raise ValueError("Weather dataset is empty.")

    if data.index.isna().any():
        raise ValueError("Invalid or missing dates detected.")

    data = data.sort_index()

    if not data.index.is_unique:
        raise ValueError("Duplicate dates detected.")

    missing_columns = [
        col for col in WEATHER_COLUMNS
        if col not in data.columns
    ]

    if missing_columns:
        raise ValueError(
            f"Missing weather columns: {missing_columns}"
        )

    return data


# =====================================================
# 3. PREDICTION FEATURE ENGINEERING
# Shared with training: src/features/build_features.py
# =====================================================

def create_prediction_features(data):
    return build_latest_features(
        data,
        expected_features=temperature_model.feature_names_in_,
    )


# =====================================================
# 4. LOAD DATA AND TRAINED MODELS
# =====================================================

df = load_weather_data()

temperature_model, rain_model = load_models(
    TEMP_MODEL_PATH,
    RAIN_MODEL_PATH,
)

rain_threshold = read_rain_threshold(RAIN_THRESHOLD_PATH)

temperature_model_name = read_model_name(
    TEMP_MODEL_INFO_PATH,
    "Temperature Model",
)

rain_model_name = read_model_name(
    RAIN_MODEL_INFO_PATH,
    "Rain Model",
)


# =====================================================
# 5. FASTAPI APPLICATION
# =====================================================

app = FastAPI(
    title="Tunis Weather Prediction API",
    description=(
        "Machine Learning API for next-day "
        "temperature and rainfall prediction."
    ),
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# =====================================================
# 6. API ENDPOINTS
# =====================================================

@app.get("/")
def home():
    return {
        "message": "Tunis Weather Prediction API is running",
        "docs": "/docs",
    }


@app.get("/api/health")
def health():
    return {
        "status": "healthy",
        "dataset_loaded": not df.empty,
        "temperature_model": temperature_model_name,
        "rain_model": rain_model_name,
    }


@app.get("/api/prediction/next-day")
def get_next_day_prediction():

    result = predict_next_day(
        data=df,
        temperature_model=temperature_model,
        rain_model=rain_model,
        rain_threshold=rain_threshold,
        feature_builder=create_prediction_features,
    )

    return {
        "temperature": float(result["temperature"]),
        "rain_probability": float(result["rain_probability"]),
        "rain": bool(result["rain"]),
        "prediction_date": str(result["prediction_date"]),
        "last_observation_date": str(
            result["last_observation_date"]
        ),
        "temperature_model": temperature_model_name,
        "rain_model": rain_model_name,
        "data_source": "Meteostat",
        "station": "Tunis-Carthage (60715)",
    }


@app.get("/api/metrics")
def get_model_metrics():
    """
    Test-set metrics of the selected models, read from the files
    generated by notebooks 06 and 07 (always up to date after
    retraining).
    """

    processed = PROJECT_ROOT / "data" / "processed"

    def read_csv(name, **kwargs):
        path = processed / name
        if not path.exists():
            raise HTTPException(
                status_code=404,
                detail=f"Evaluation file not found: {name}",
            )
        return pd.read_csv(path, **kwargs)

    def to_float(value):
        value = safe_float(value)
        return None if np.isnan(value) else float(value)

    temp = read_csv("temperature_final_comparison.csv")
    rain = read_csv("rain_final_comparison.csv")
    confusion = read_csv("rain_best_confusion_matrix.csv", index_col=0)
    temp_predictions = read_csv(
        "temperature_best_predictions.csv", parse_dates=["target_date"]
    )
    rain_predictions = read_csv(
        "rain_best_predictions.csv", parse_dates=["target_date"]
    )

    temp_model = temp.iloc[-1]
    temp_baseline = temp.iloc[0]
    rain_model = rain.iloc[-1]
    rain_baseline = rain.iloc[0]

    improvement = (
        (temp_baseline["MAE"] - temp_model["MAE"])
        / temp_baseline["MAE"] * 100
    )

    return {
        "dataset": {
            "start_date": str(df.index.min().date()),
            "end_date": str(df.index.max().date()),
            "observations": int(len(df)),
        },
        "temperature": {
            "model": temperature_model_name,
            "mae": to_float(temp_model["MAE"]),
            "rmse": to_float(temp_model["RMSE"]),
            "r2": to_float(temp_model["R2"]),
            "baseline_mae": to_float(temp_baseline["MAE"]),
            "improvement_percent": to_float(improvement),
            "test_samples": int(temp_model["Samples"]),
            "test_start": str(temp_predictions["target_date"].min().date()),
            "test_end": str(temp_predictions["target_date"].max().date()),
        },
        "rain": {
            "model": rain_model_name,
            "threshold": to_float(rain_threshold),
            "accuracy": to_float(rain_model["Accuracy"]),
            "precision": to_float(rain_model["Precision"]),
            "recall": to_float(rain_model["Recall"]),
            "f1": to_float(rain_model["F1"]),
            "roc_auc": to_float(rain_model["ROC-AUC"]),
            "baseline_accuracy": to_float(rain_baseline["Accuracy"]),
            "test_samples": int(len(rain_predictions)),
            "test_start": str(rain_predictions["target_date"].min().date()),
            "test_end": str(rain_predictions["target_date"].max().date()),
            "confusion_matrix": {
                "true_negative": int(confusion.iloc[0, 0]),
                "false_positive": int(confusion.iloc[0, 1]),
                "false_negative": int(confusion.iloc[1, 0]),
                "true_positive": int(confusion.iloc[1, 1]),
            },
        },
    }


# =====================================================
# 7. CUSTOM WEATHER PREDICTION
# =====================================================

class CustomWeatherInput(BaseModel):
    tavg: float = Field(ge=-30, le=60)
    tmin: float = Field(ge=-40, le=55)
    tmax: float = Field(ge=-35, le=65)
    prcp: float = Field(ge=0, le=1000)
    wspd: float = Field(ge=0, le=300)
    pres: float = Field(ge=800, le=1100)
    # Optional (hourly Meteostat aggregates). If omitted, the last
    # observed values are kept.
    rhum: float | None = Field(default=None, ge=0, le=100)
    dwpt: float | None = Field(default=None, ge=-40, le=40)
    wdir: float | None = Field(default=None, ge=0, le=360)


@app.post("/api/prediction/custom")
def get_custom_prediction(payload: CustomWeatherInput):

    if not (payload.tmin <= payload.tavg <= payload.tmax):
        raise HTTPException(
            status_code=422,
            detail="Temperature must satisfy: tmin <= tavg <= tmax."
        )

    # Create a temporary copy; original dataset is never modified.
    custom_data = df.copy()

    last_date = custom_data.index[-1]

    custom_data.loc[last_date, WEATHER_COLUMNS] = [
        payload.tavg,
        payload.tmin,
        payload.tmax,
        payload.prcp,
        payload.wspd,
        payload.pres,
    ]

    for column in ["rhum", "dwpt", "wdir"]:
        value = getattr(payload, column)
        if value is not None and column in custom_data.columns:
            custom_data.loc[last_date, column] = value

    result = predict_next_day(
        data=custom_data,
        temperature_model=temperature_model,
        rain_model=rain_model,
        rain_threshold=rain_threshold,
        feature_builder=create_prediction_features,
    )

    return {
        "temperature": float(result["temperature"]),
        "rain_probability": float(result["rain_probability"]),
        "rain": bool(result["rain"]),
        "prediction_date": str(result["prediction_date"]),
        "last_observation_date": str(result["last_observation_date"]),
        "temperature_model": temperature_model_name,
        "rain_model": rain_model_name,
        "data_source": "Meteostat + Custom Input",
        "station": "Tunis-Carthage (60715)",
        "prediction_mode": "custom_simulation",
        "custom_observation": {
            "tavg": payload.tavg,
            "tmin": payload.tmin,
            "tmax": payload.tmax,
            "prcp": payload.prcp,
            "wspd": payload.wspd,
            "pres": payload.pres,
            "rhum": payload.rhum,
            "dwpt": payload.dwpt,
            "wdir": payload.wdir,
        },
    }
