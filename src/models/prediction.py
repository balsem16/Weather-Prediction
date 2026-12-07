from pathlib import Path

import joblib


def read_model_name(path, fallback):
    """Read the saved model name from a text file."""

    path = Path(path)

    if not path.exists():
        return fallback

    name = path.read_text(
        encoding="utf-8"
    ).strip()

    return name if name else fallback


def read_rain_threshold(path):
    """Read and validate the rainfall classification threshold."""

    path = Path(path)

    if not path.exists():
        raise FileNotFoundError(
            f"Rain threshold file not found: {path}"
        )

    threshold = float(
        path.read_text(encoding="utf-8").strip()
    )

    if not 0 <= threshold <= 1:
        raise ValueError(
            "Rain threshold must be between 0 and 1."
        )

    return threshold


def load_models(temperature_model_path, rain_model_path):
    """Load the trained temperature and rainfall models."""

    temperature_model_path = Path(temperature_model_path)
    rain_model_path = Path(rain_model_path)

    if not temperature_model_path.exists():
        raise FileNotFoundError(temperature_model_path)

    if not rain_model_path.exists():
        raise FileNotFoundError(rain_model_path)

    temperature_model = joblib.load(
        temperature_model_path
    )

    rain_model = joblib.load(
        rain_model_path
    )

    return temperature_model, rain_model


def predict_next_day(
    data,
    temperature_model,
    rain_model,
    rain_threshold,
    feature_builder
):
    """
    Predict next-day temperature and rainfall.

    feature_builder must return:
        prediction_df, target_dates
    """

    prediction_df, target_dates = feature_builder(data)

    if prediction_df.empty or len(target_dates) == 0:
        raise ValueError(
            "No data available for prediction."
        )

    X_latest = prediction_df.iloc[[-1]].copy()

    temp_features = getattr(
        temperature_model,
        "feature_names_in_",
        None
    )

    rain_features = getattr(
        rain_model,
        "feature_names_in_",
        None
    )

    if temp_features is None or rain_features is None:
        raise ValueError(
            "The models do not expose feature_names_in_. "
            "Check model training and saved model files."
        )

    temp_features = list(temp_features)
    rain_features = list(rain_features)

    if set(X_latest.columns) != set(temp_features):

        missing = set(temp_features) - set(X_latest.columns)
        extra = set(X_latest.columns) - set(temp_features)

        raise ValueError(
            f"Temperature feature mismatch. "
            f"Missing: {missing}. Extra: {extra}"
        )

    if set(X_latest.columns) != set(rain_features):

        missing = set(rain_features) - set(X_latest.columns)
        extra = set(X_latest.columns) - set(rain_features)

        raise ValueError(
            f"Rain feature mismatch. "
            f"Missing: {missing}. Extra: {extra}"
        )

    X_temp = X_latest[temp_features]
    X_rain = X_latest[rain_features]

    predicted_temperature = (
        temperature_model.predict(X_temp)[0]
    )

    probabilities = rain_model.predict_proba(X_rain)[0]

    classes = list(rain_model.classes_)

    if 1 not in classes:
        raise ValueError(
            "Rain class 1 was not found."
        )

    rain_class_index = classes.index(1)

    rain_probability = float(
        probabilities[rain_class_index]
    )

    predicted_rain = (
        rain_probability >= rain_threshold
    )

    return {
        "temperature": float(predicted_temperature),
        "rain_probability": rain_probability,
        "rain": bool(predicted_rain),
        "prediction_date": target_dates[-1],
        "last_observation_date": data.index[-1]
    }
