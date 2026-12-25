"""Tests for the shared feature engineering (src/features/build_features.py)."""

import numpy as np
import pandas as pd
import pytest

from src.features.build_features import (
    BASE_WEATHER_COLUMNS,
    build_features,
    build_latest_features,
    get_feature_columns,
)


@pytest.fixture
def weather():
    """60 days of synthetic daily weather with hourly aggregates."""
    rng = np.random.default_rng(0)
    index = pd.date_range("2024-01-01", periods=60, freq="D", name="time")
    tavg = 15 + rng.normal(0, 2, len(index))

    return pd.DataFrame(
        {
            "tavg": tavg,
            "tmin": tavg - 4,
            "tmax": tavg + 5,
            "prcp": rng.choice([0.0, 0.0, 0.0, 2.5], len(index)),
            "wspd": rng.uniform(5, 25, len(index)),
            "pres": rng.uniform(1005, 1025, len(index)),
            "rhum": rng.uniform(50, 90, len(index)),
            "dwpt": tavg - 5,
            "wdir": rng.uniform(0, 360, len(index)),
        },
        index=index,
    )


def test_targets_are_next_day_values(weather):
    features = build_features(weather)

    np.testing.assert_allclose(
        features["target_tavg"].iloc[:-1].to_numpy(),
        weather["tavg"].iloc[1:].to_numpy(),
    )

    expected_rain = (weather["prcp"].shift(-1) > 0).iloc[:-1].astype(int)
    np.testing.assert_array_equal(
        features["target_rain"].iloc[:-1].to_numpy(dtype=int),
        expected_rain.to_numpy(),
    )

    # The last day has no next-day target.
    assert pd.isna(features["target_tavg"].iloc[-1])


def test_no_future_leakage(weather):
    """Changing future observations must not change past features."""
    cut = 40
    original = build_features(weather)

    modified = weather.copy()
    modified.iloc[cut + 1:] = modified.iloc[cut + 1:] * 3

    changed = build_features(modified)
    columns = get_feature_columns(original)

    pd.testing.assert_frame_equal(
        original[columns].iloc[: cut + 1],
        changed[columns].iloc[: cut + 1],
    )


def test_lags_and_rolling_windows(weather):
    features = build_features(weather)
    day = 20

    assert features["tavg_lag_1"].iloc[day] == pytest.approx(weather["tavg"].iloc[day - 1])
    assert features["pres_lag_7"].iloc[day] == pytest.approx(weather["pres"].iloc[day - 7])
    assert features["tavg_rolling_mean_7"].iloc[day] == pytest.approx(
        weather["tavg"].iloc[day - 6: day + 1].mean()
    )
    assert features["pres_change_1"].iloc[day] == pytest.approx(
        weather["pres"].iloc[day] - weather["pres"].iloc[day - 1]
    )


def test_wind_direction_is_circular(weather):
    features = build_features(weather)

    assert "wdir_current" not in features.columns
    radius = features["wdir_sin_current"] ** 2 + features["wdir_cos_current"] ** 2
    np.testing.assert_allclose(radius, 1.0)


def test_works_without_hourly_variables(weather):
    features = build_features(weather[BASE_WEATHER_COLUMNS])

    assert "rhum_current" not in features.columns
    assert "dewpoint_depression" not in features.columns
    assert "tavg_lag_1" in features.columns


def test_missing_required_column_raises(weather):
    with pytest.raises(ValueError, match="Missing weather columns"):
        build_features(weather.drop(columns=["pres"]))


def test_latest_features_predict_the_next_day(weather):
    prediction_df, target_dates = build_latest_features(weather)

    assert len(prediction_df) == 1
    assert target_dates[0] == weather.index[-1] + pd.Timedelta(days=1)
    assert not any(c.startswith("target_") for c in prediction_df.columns)


def test_latest_features_follow_expected_order(weather):
    expected = ["pres_current", "tavg_lag_1", "month"]
    prediction_df, _ = build_latest_features(weather, expected_features=expected)

    assert list(prediction_df.columns) == expected

    with pytest.raises(ValueError, match="Missing features"):
        build_latest_features(weather, expected_features=["unknown_feature"])
