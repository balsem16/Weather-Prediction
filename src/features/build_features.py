"""
Shared feature engineering for the Tunis weather project.

Used by:
- notebooks/03_feature_engineering.py  (training dataset)
- backend/api.py                       (FastAPI predictions)
- dashboard/app.py                     (Streamlit predictions)

Each row describes day D and is used to predict day D + 1.
Only observations available up to day D are used.
"""

import numpy as np
import pandas as pd


# Variables from the Meteostat daily endpoint
BASE_WEATHER_COLUMNS = ["tavg", "tmin", "tmax", "prcp", "wspd", "pres"]

# Variables aggregated from Meteostat hourly data (optional)
EXTRA_WEATHER_COLUMNS = ["rhum", "dwpt", "wdir"]

TARGET_COLUMNS = ["target_tavg", "target_rain", "target_date"]

LAG_DAYS = [1, 2, 3, 7]

MONTH_TO_SEASON = {
    12: 0, 1: 0, 2: 0,
    3: 1, 4: 1, 5: 1,
    6: 2, 7: 2, 8: 2,
    9: 3, 10: 3, 11: 3,
}


def get_weather_columns(data):
    """Return the weather columns available in the dataset."""

    missing = [c for c in BASE_WEATHER_COLUMNS if c not in data.columns]

    if missing:
        raise ValueError(f"Missing weather columns: {missing}")

    extra = [c for c in EXTRA_WEATHER_COLUMNS if c in data.columns]

    return BASE_WEATHER_COLUMNS + extra


def build_features(data):
    """
    Build the full feature table (features + next-day targets).

    `data` must be a daily DataFrame indexed by date.
    """

    if data.empty:
        raise ValueError("Cannot create features from an empty dataset.")

    columns = get_weather_columns(data)

    weather = data[columns].copy().sort_index()

    for column in columns:
        weather[column] = pd.to_numeric(weather[column], errors="coerce")

    features = pd.DataFrame(index=weather.index)

    # ---------------------------------------------
    # Targets (next day)
    # ---------------------------------------------
    next_day_rain = weather["prcp"].shift(-1)

    features["target_tavg"] = weather["tavg"].shift(-1)
    features["target_rain"] = (
        next_day_rain.gt(0)
        .where(next_day_rain.notna())
        .astype("Int64")
    )

    # ---------------------------------------------
    # Calendar features (of the target day)
    # ---------------------------------------------
    target_dates = weather.index + pd.Timedelta(days=1)
    days_in_year = np.where(target_dates.is_leap_year, 366, 365)

    features["day_of_week"] = target_dates.dayofweek
    features["month"] = target_dates.month
    features["day_of_year"] = target_dates.dayofyear
    features["month_sin"] = np.sin(2 * np.pi * features["month"] / 12)
    features["month_cos"] = np.cos(2 * np.pi * features["month"] / 12)
    features["day_of_year_sin"] = np.sin(
        2 * np.pi * features["day_of_year"] / days_in_year
    )
    features["day_of_year_cos"] = np.cos(
        2 * np.pi * features["day_of_year"] / days_in_year
    )
    features["season"] = features["month"].map(MONTH_TO_SEASON)
    features["target_date"] = target_dates

    # ---------------------------------------------
    # Wind direction -> sin / cos (circular variable)
    # ---------------------------------------------
    numeric = weather.copy()

    if "wdir" in numeric.columns:
        radians = np.deg2rad(numeric["wdir"])
        numeric["wdir_sin"] = np.sin(radians)
        numeric["wdir_cos"] = np.cos(radians)
        numeric = numeric.drop(columns=["wdir"])

    numeric_columns = list(numeric.columns)

    # ---------------------------------------------
    # Current-day values and lags
    # ---------------------------------------------
    for column in numeric_columns:
        features[f"{column}_current"] = numeric[column]

    for column in numeric_columns:
        for lag in LAG_DAYS:
            features[f"{column}_lag_{lag}"] = numeric[column].shift(lag)

    # ---------------------------------------------
    # Rolling statistics
    # ---------------------------------------------
    for window in [3, 7, 30]:
        features[f"tavg_rolling_mean_{window}"] = (
            weather["tavg"].rolling(window, min_periods=window).mean()
        )

    features["prcp_rolling_sum_7"] = (
        weather["prcp"].rolling(7, min_periods=7).sum()
    )

    # ---------------------------------------------
    # Change / dynamic features
    # ---------------------------------------------
    rain_day = weather["prcp"].gt(0).where(weather["prcp"].notna())

    features["pres_change_1"] = weather["pres"] - weather["pres"].shift(1)
    features["pres_change_3"] = weather["pres"] - weather["pres"].shift(3)
    features["temp_range"] = weather["tmax"] - weather["tmin"]
    features["tavg_change_1"] = weather["tavg"] - weather["tavg"].shift(1)
    features["tavg_anomaly_30"] = (
        weather["tavg"] - features["tavg_rolling_mean_30"]
    )
    features["rain_today"] = rain_day.astype(float)
    features["rain_days_7"] = (
        rain_day.astype(float).rolling(7, min_periods=7).sum()
    )

    if "rhum" in weather.columns:
        features["rhum_change_1"] = (
            weather["rhum"] - weather["rhum"].shift(1)
        )

    if "dwpt" in weather.columns:
        # Dew point depression: small value = air close to saturation
        features["dewpoint_depression"] = weather["tavg"] - weather["dwpt"]

    features = features.replace([np.inf, -np.inf], np.nan)
    features.index.name = "time"

    return features


def get_feature_columns(features):
    """Feature columns (everything except the targets)."""

    return [c for c in features.columns if c not in TARGET_COLUMNS]


def build_latest_features(data, expected_features=None):
    """
    Build the feature row of the last observed day.

    Returns (prediction_df, target_dates), the format expected by
    src.models.prediction.predict_next_day.
    """

    features = build_features(data)

    latest = features.iloc[[-1]]
    prediction_df = latest[get_feature_columns(features)].copy()

    if expected_features is not None:
        expected_features = list(expected_features)

        missing = [c for c in expected_features if c not in prediction_df]

        if missing:
            raise ValueError(
                f"Prediction feature mismatch. Missing features: {missing}"
            )

        prediction_df = prediction_df[expected_features]

    target_dates = pd.DatetimeIndex(latest["target_date"])

    return prediction_df, target_dates
