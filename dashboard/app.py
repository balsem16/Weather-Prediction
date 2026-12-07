import sys
from pathlib import Path

import streamlit as st
import pandas as pd
import numpy as np
import matplotlib.pyplot as plt
import seaborn as sns

from sklearn.inspection import permutation_importance

PROJECT_ROOT = Path(__file__).resolve().parent.parent

if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from src.models.prediction import (
    read_model_name,
    read_rain_threshold as read_rain_threshold_from_file,
    load_models as load_trained_models,
    predict_next_day as generate_next_day_prediction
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

FEATURES_PATH = (
    PROJECT_ROOT
    / "data"
    / "processed"
    / "tunis_weather_features.csv"
)

PROCESSED_PATH = PROJECT_ROOT / "data" / "processed"

TEMP_MODEL_PATH = (
    PROJECT_ROOT
    / "models"
    / "temperature_best_model.joblib"
)

RAIN_MODEL_PATH = (
    PROJECT_ROOT
    / "models"
    / "rain_best_model.joblib"
)

TEMP_MODEL_INFO_PATH = (
    PROJECT_ROOT
    / "models"
    / "temperature_best_model.txt"
)

RAIN_MODEL_INFO_PATH = (
    PROJECT_ROOT
    / "models"
    / "rain_best_model.txt"
)

RAIN_THRESHOLD_PATH = (
    PROJECT_ROOT
    / "models"
    / "rain_best_threshold.txt"
)

WEATHER_COLUMNS = [
    "tavg",
    "tmin",
    "tmax",
    "prcp",
    "wspd",
    "pres"
]


# =====================================================
# 2. PAGE CONFIGURATION
# =====================================================

st.set_page_config(
    page_title="Tunis Weather Prediction",
    page_icon="",
    layout="wide"
)

# =====================================================
# 3. LOAD WEATHER DATA
# =====================================================

@st.cache_data
def load_data():

    if not DATA_PATH.exists():
        raise FileNotFoundError(
            f"Weather dataset not found: {DATA_PATH}"
        )

    data = pd.read_csv(
        DATA_PATH,
        index_col="time",
        parse_dates=True
    )

    if data.empty:
        raise ValueError("Weather dataset is empty.")

    if data.index.isna().any():
        raise ValueError(
            "Invalid or missing dates detected in the dataset."
        )

    data = data.sort_index()

    if not data.index.is_unique:
        raise ValueError(
            "Duplicate dates detected in the dataset."
        )

    expected_dates = pd.date_range(
        start=data.index.min(),
        end=data.index.max(),
        freq="D"
    )

    missing_dates = expected_dates.difference(
        data.index
    )

    if len(missing_dates) > 0:
        raise ValueError(
            f"Missing calendar dates detected: "
            f"{len(missing_dates)}. "
            f"First missing dates: "
            f"{missing_dates[:5].tolist()}"
        )

    return data


@st.cache_data
def load_feature_data():

    if not FEATURES_PATH.exists():
        raise FileNotFoundError(
            f"Feature dataset not found: {FEATURES_PATH}"
        )

    data = pd.read_csv(
        FEATURES_PATH,
        index_col=0,
        parse_dates=True
    )

    if data.empty:
        raise ValueError(
            "Feature dataset is empty."
        )

    return data.sort_index()


# =====================================================
# 4. MODEL INFORMATION
# =====================================================

def read_rain_threshold():

    return read_rain_threshold_from_file(
        RAIN_THRESHOLD_PATH
    )


# =====================================================
# 5. LOAD TRAINED MODELS
# =====================================================

@st.cache_resource
def load_models():

    return load_trained_models(
        TEMP_MODEL_PATH,
        RAIN_MODEL_PATH
    )


# =====================================================
# 6. INITIALIZE PROJECT
# =====================================================

try:

    df = load_data()

    temperature_model, rain_model = load_models()

    rain_threshold = read_rain_threshold()

    temperature_model_name = read_model_name(
        TEMP_MODEL_INFO_PATH,
        "Temperature Model"
    )

    rain_model_name = read_model_name(
        RAIN_MODEL_INFO_PATH,
        "Rain Model"
    )

except Exception as error:

    st.error(
        f"Unable to load project data or models: {error}"
    )

    st.stop()


missing_weather_columns = [
    column
    for column in WEATHER_COLUMNS
    if column not in df.columns
]

if missing_weather_columns:

    st.error(
        f"Missing weather columns: "
        f"{missing_weather_columns}"
    )

    st.stop()
# =====================================================
# 7. GENERAL HELPER FUNCTIONS
# =====================================================

def safe_float(value, default=np.nan):

    try:
        if pd.isna(value):
            return default

        return float(value)

    except (TypeError, ValueError):
        return default


def format_number(value, decimals=2, suffix=""):

    if pd.isna(value):
        return "N/A"

    return f"{value:.{decimals}f}{suffix}"


def get_latest_observation_date(data):

    return pd.Timestamp(data.index.max())


def get_next_prediction_date(data):

    return get_latest_observation_date(data) + pd.Timedelta(days=1)


def get_weather_statistics(data):

    return {
        "average_temperature": data["tavg"].mean(),
        "maximum_temperature": data["tmax"].max(),
        "minimum_temperature": data["tmin"].min(),
        "temperature_std": data["tavg"].std(),
        "average_rainfall": data["prcp"].mean(),
        "total_observations": len(data)
    }


# =====================================================
# 8. FEATURE ENGINEERING FOR NEXT-DAY PREDICTION
# =====================================================

def create_prediction_features(data):
    """
    Build the latest feature row (observations up to the last day).
    Shared with training: src/features/build_features.py
    """

    return build_latest_features(
        data,
        expected_features=temperature_model.feature_names_in_
    )


# =====================================================
# 9. NEXT-DAY PREDICTION
# =====================================================

def get_next_day_prediction():

    result = generate_next_day_prediction(
        data=df,
        temperature_model=temperature_model,
        rain_model=rain_model,
        rain_threshold=rain_threshold,
        feature_builder=create_prediction_features
    )

    return result


try:

    next_day_result = get_next_day_prediction()

except Exception as error:

    next_day_result = None

    prediction_error = str(error)

else:

    prediction_error = None


# =====================================================
# 10. LOAD MODEL EVALUATION FILES
# =====================================================

def load_processed_csv(filename):

    file_path = PROCESSED_PATH / filename

    if not file_path.exists():
        return None

    try:

        return pd.read_csv(file_path)

    except Exception:
        return None


temperature_comparison = load_processed_csv(
    "temperature_final_comparison.csv"
)

rain_comparison = load_processed_csv(
    "rain_final_comparison.csv"
)

temperature_predictions = load_processed_csv(
    "temperature_best_predictions.csv"
)

rain_predictions = load_processed_csv(
    "rain_best_predictions.csv"
)

rain_confusion_matrix = load_processed_csv(
    "rain_best_confusion_matrix.csv"
)

temperature_feature_importance = load_processed_csv(
    "temperature_feature_importance.csv"
)

rain_feature_importance = load_processed_csv(
    "rain_feature_importance.csv"
)

temperature_model_comparison = load_processed_csv(
    "temperature_model_comparison.csv"
)

rain_model_comparison = load_processed_csv(
    "rain_model_comparison.csv"
)

rain_threshold_comparison = load_processed_csv(
    "rain_model_threshold_comparison.csv"
)


# =====================================================
# 11. MODEL METRICS
# =====================================================

# Read from the files generated by notebooks 06 and 07
# (last row = selected model), so the dashboard stays up to date
# after each retraining.

def read_final_metrics(comparison, columns):

    if comparison is None or comparison.empty:
        return {column: np.nan for column in columns}

    row = comparison.iloc[-1]

    return {
        column: safe_float(row.get(column))
        for column in columns
    }


TEMPERATURE_METRICS = read_final_metrics(
    temperature_comparison,
    ["MAE", "RMSE", "R2"]
)

RAIN_METRICS = read_final_metrics(
    rain_comparison,
    ["Accuracy", "Precision", "Recall", "F1", "ROC-AUC"]
)


# =====================================================
# 12. DISPLAY HELPERS
# =====================================================

def display_metric_card(
    title,
    value,
    help_text=None
):

    st.metric(
        label=title,
        value=value,
        help=help_text
    )


def display_section_title(title):

    st.markdown("---")

    st.subheader(title)


def display_no_data_message(message):

    st.info(message)
def prepare_chart_data(data):
    chart_data = data.copy()

    if isinstance(chart_data, pd.Series):
        chart_data = pd.to_numeric(chart_data, errors="coerce")
        chart_data = chart_data.replace([np.inf, -np.inf], np.nan)
        chart_data = chart_data.dropna()
    else:
        for column in chart_data.columns:
            chart_data[column] = pd.to_numeric(
                chart_data[column], errors="coerce"
            )

        chart_data = chart_data.replace([np.inf, -np.inf], np.nan)
        chart_data = chart_data.dropna(how="any")

    return chart_data

def style_chart():

    plt.tight_layout()

    st.pyplot(
        plt,
        width="stretch"
    )

    plt.close()

# =====================================================
# 13. HEADER
# =====================================================

st.title("Tunis Weather Prediction")

st.markdown(
    "Next-day temperature and rainfall prediction for "
    "Tunis-Carthage, Tunisia, using Machine Learning."
)

st.caption(
    "Data source: Meteostat | Station: Tunis-Carthage (60715)"
)

st.info(
    f"Historical observations available until "
    f"{df.index.max().strftime('%d %B %Y')}. "
    "Predictions are machine learning estimates based on these "
    "observations, not an official weather forecast."
)


# =====================================================
# 14. SIDEBAR
# =====================================================

st.sidebar.title(" Weather Prediction")

st.sidebar.markdown(
    "### Navigation"
)

page = st.sidebar.radio(
    "Select a page",
    [
        "Dashboard",
        "Next-Day Prediction",
        "Historical Analysis",
        "Model Performance"
    ]
)

st.sidebar.markdown("---")

st.sidebar.markdown("### Dataset Information")

st.sidebar.write(
    f"**Location:** Tunis-Carthage, Tunisia"
)

st.sidebar.write(
    f"**Station ID:** 60715"
)

st.sidebar.write(
    f"**Start date:** "
    f"{df.index.min().strftime('%d/%m/%Y')}"
)

st.sidebar.write(
    f"**End date:** "
    f"{df.index.max().strftime('%d/%m/%Y')}"
)

st.sidebar.write(
    f"**Observations:** {len(df):,}"
)

st.sidebar.markdown("---")

st.sidebar.markdown("### Machine Learning Models")

st.sidebar.write(
    f"**Temperature:** {temperature_model_name}"
)

st.sidebar.write(
    f"**Rainfall:** {rain_model_name}"
)

st.sidebar.markdown("---")

st.sidebar.caption(
    "Developed for Machine Learning Project"
)


# =====================================================
# 15. DASHBOARD PAGE
# =====================================================

if page == "Dashboard":

    st.header(" Weather Dashboard")

    st.markdown(
        "Overview of historical weather observations "
        "and the latest available weather conditions."
    )

    latest_date = df.index.max()

    latest_weather = df.loc[latest_date]

    # -------------------------------------------------
    # Latest weather information
    # -------------------------------------------------

    st.subheader("Latest Weather Observation")

    st.caption(
        latest_date.strftime("%d %B %Y")
    )

    col1, col2, col3, col4 = st.columns(4)

    with col1:

        display_metric_card(
            "Average Temperature",
            format_number(
                latest_weather["tavg"],
                1,
                " °C"
            )
        )

    with col2:

        display_metric_card(
            "Minimum Temperature",
            format_number(
                latest_weather["tmin"],
                1,
                " °C"
            )
        )

    with col3:

        display_metric_card(
            "Maximum Temperature",
            format_number(
                latest_weather["tmax"],
                1,
                " °C"
            )
        )

    with col4:

        display_metric_card(
            "Precipitation",
            format_number(
                latest_weather["prcp"],
                1,
                " mm"
            )
        )

    col5, col6, col7 = st.columns(3)

    with col5:

        display_metric_card(
            "Wind Speed",
            format_number(
                latest_weather["wspd"],
                1,
                " km/h"
            )
        )

    with col6:

        display_metric_card(
            "Pressure",
            format_number(
                latest_weather["pres"],
                1,
                " hPa"
            )
        )

    with col7:

        display_metric_card(
            "Total Observations",
            f"{len(df):,}"
        )

    # -------------------------------------------------
    # Next-day prediction summary
    # -------------------------------------------------

    display_section_title(
        " Next-Day Weather Prediction"
    )

    if prediction_error:

        st.error(
            f"Prediction could not be generated: "
            f"{prediction_error}"
        )

    elif next_day_result is not None:

        prediction_date = pd.Timestamp(
            next_day_result["prediction_date"]
        )

        st.caption(
            f"Prediction date: "
            f"{prediction_date.strftime('%d %B %Y')}"
        )

        pred_col1, pred_col2, pred_col3 = st.columns(3)

        with pred_col1:

            display_metric_card(
                "Predicted Average Temperature",
                format_number(
                    next_day_result["temperature"],
                    1,
                    " °C"
                )
            )

        with pred_col2:

            display_metric_card(
                "Rain Probability",
                format_number(
                    next_day_result["rain_probability"] * 100,
                    1,
                    "%"
                )
            )

        with pred_col3:

            rain_label = (
                "Rain"
                if next_day_result["rain"]
                else "No Rain"
            )

            display_metric_card(
                "Rain Prediction",
                rain_label
            )

    # -------------------------------------------------
    # Historical temperature trend
    # -------------------------------------------------

    display_section_title(
        " Historical Temperature Trend"
    )

    temperature_data = df[
        ["tavg", "tmin", "tmax"]
    ].copy()

    temperature_data = temperature_data.rename(
        columns={
            "tavg": "Average Temperature",
            "tmin": "Minimum Temperature",
            "tmax": "Maximum Temperature"
        }
    )

    temperature_data = prepare_chart_data(temperature_data)
    if not temperature_data.empty:

        st.line_chart(
            temperature_data,
            width="stretch"
        )
    else:
        st.info("No valid temperature data available for charting.")

    # -------------------------------------------------
    # Monthly temperature
    # -------------------------------------------------

    display_section_title(
        " Monthly Average Temperature"
    )

    monthly_temperature = (
        df["tavg"]
        .groupby(df.index.month)
        .mean()
    )

    monthly_temperature.index = [
        "Jan", "Feb", "Mar", "Apr",
        "May", "Jun", "Jul", "Aug",
        "Sep", "Oct", "Nov", "Dec"
    ]

    monthly_temperature = prepare_chart_data(
        monthly_temperature
    )

    if not monthly_temperature.empty:

        st.bar_chart(
            monthly_temperature,
            width="stretch"
        )
    else:
        st.info("No monthly temperature data available for charting.")
    # -------------------------------------------------
    # Recent precipitation
    # -------------------------------------------------

    display_section_title(
        " Recent Rainfall"
    )

    recent_rainfall = df[
        ["prcp"]
    ].tail(30)

    recent_rainfall = recent_rainfall.rename(
        columns={
            "prcp": "Precipitation (mm)"
        }
    )

    recent_rainfall = prepare_chart_data(
        recent_rainfall
    )

    if not recent_rainfall.empty:

        st.bar_chart(
            recent_rainfall,
            width="stretch"
        )

    else:
        st.info("No recent rainfall observations available.")
    # -------------------------------------------------
    # Historical statistics
    # -------------------------------------------------

    display_section_title(
        " Historical Statistics"
    )

    stats = get_weather_statistics(df)

    stat_col1, stat_col2, stat_col3, stat_col4 = (
        st.columns(4)
    )

    with stat_col1:

        display_metric_card(
            "Average Temperature",
            format_number(
                stats["average_temperature"],
                1,
                " °C"
            )
        )

    with stat_col2:

        display_metric_card(
            "Maximum Temperature",
            format_number(
                stats["maximum_temperature"],
                1,
                " °C"
            )
        )

    with stat_col3:

        display_metric_card(
            "Minimum Temperature",
            format_number(
                stats["minimum_temperature"],
                1,
                " °C"
            )
        )

    with stat_col4:

        display_metric_card(
            "Temperature Std",
            format_number(
                stats["temperature_std"],
                1,
                " °C"
            )
        )


# =====================================================
# 16. NEXT-DAY PREDICTION PAGE
# =====================================================

elif page == "Next-Day Prediction":

    st.header(" Next-Day Weather Prediction")

    st.markdown(
        """
        Predict tomorrow's average temperature and
        probability of rainfall using trained
        Machine Learning models.
        """
    )

    st.markdown("---")

    st.subheader("Prediction Information")

    st.write(
        f"**Last observation date:** "
        f"{df.index.max().strftime('%d %B %Y')}"
    )

    if next_day_result is not None:

        prediction_date = pd.Timestamp(
            next_day_result["prediction_date"]
        )

        st.write(
            f"**Prediction date:** "
            f"{prediction_date.strftime('%d %B %Y')}"
        )

        st.write(
            f"**Temperature model:** "
            f"{temperature_model_name}"
        )

        st.write(
            f"**Rainfall model:** "
            f"{rain_model_name}"
        )

        st.write(
            f"**Rain threshold:** "
            f"{rain_threshold:.2f}"
        )

        st.markdown("---")

        st.subheader(" Temperature Prediction")

        temp_prediction = next_day_result[
            "temperature"
        ]

        st.metric(
            label="Predicted Average Temperature",
            value=f"{temp_prediction:.1f} °C"
        )

        st.markdown("---")

        st.subheader(" Rainfall Prediction")

        rain_probability = next_day_result[
            "rain_probability"
        ]

        rain_prediction = next_day_result[
            "rain"
        ]

        col1, col2 = st.columns(2)

        with col1:

            st.metric(
                "Rain Probability",
                f"{rain_probability * 100:.1f}%"
            )

        with col2:

            st.metric(
                "Rain Threshold",
                f"{rain_threshold * 100:.1f}%"
            )

        st.progress(
            float(
                np.clip(rain_probability, 0, 1)
            )
        )

        if rain_prediction:

            st.warning(
                " The model predicts rainfall "
                "for the next day."
            )

        else:

            st.success(
                " The model predicts no rainfall "
                "for the next day."
            )

        st.markdown("---")

        st.subheader(" Prediction Summary")

        prediction_summary = pd.DataFrame(
            {
                "Information": [
                    "Last observation date",
                    "Prediction date",
                    "Predicted average temperature",
                    "Rain probability",
                    "Rain threshold",
                    "Rain prediction"
                ],
                "Value": [
                    next_day_result[
                        "last_observation_date"
                    ].strftime("%d/%m/%Y"),
                    prediction_date.strftime("%d/%m/%Y"),
                    f"{temp_prediction:.2f} °C",
                    f"{rain_probability * 100:.2f}%",
                    f"{rain_threshold:.2f}",
                    "Rain" if rain_prediction else "No Rain"
                ]
            }
        )

        st.dataframe(
            prediction_summary,
            width="stretch",
            hide_index=True
        )

    else:

        st.error(
            f"Unable to generate prediction: "
            f"{prediction_error}"
        )

    st.markdown("---")

    st.caption(
        "Important: These predictions are based on "
        "historical observations and trained ML models. "
        "They are not real-time meteorological forecasts."
    )

# =====================================================
# 17. HISTORICAL ANALYSIS PAGE
# =====================================================

elif page == "Historical Analysis":

    st.header(" Historical Weather Analysis")

    st.markdown(
        """
        Explore historical weather patterns in
        Tunis-Carthage through statistical analysis
        and visualizations.
        """
    )

    # -------------------------------------------------
    # Dataset overview
    # -------------------------------------------------

    st.subheader(" Dataset Overview")

    col1, col2, col3 = st.columns(3)

    with col1:

        st.metric(
            "Total Observations",
            f"{len(df):,}"
        )

    with col2:

        st.metric(
            "First Observation",
            df.index.min().strftime("%d/%m/%Y")
        )

    with col3:

        st.metric(
            "Last Observation",
            df.index.max().strftime("%d/%m/%Y")
        )

    # -------------------------------------------------
    # Temperature statistics
    # -------------------------------------------------

    display_section_title(
        " Temperature Statistics"
    )

    temp_col1, temp_col2, temp_col3, temp_col4 = (
        st.columns(4)
    )

    with temp_col1:

        st.metric(
            "Average Temperature",
            format_number(
                df["tavg"].mean(),
                1,
                " °C"
            )
        )

    with temp_col2:

        st.metric(
            "Maximum Temperature",
            format_number(
                df["tmax"].max(),
                1,
                " °C"
            )
        )

    with temp_col3:

        st.metric(
            "Minimum Temperature",
            format_number(
                df["tmin"].min(),
                1,
                " °C"
            )
        )

    with temp_col4:

        st.metric(
            "Temperature Std",
            format_number(
                df["tavg"].std(),
                1,
                " °C"
            )
        )

    # -------------------------------------------------
    # Temperature distribution
    # -------------------------------------------------

    display_section_title(
        " Temperature Distribution"
    )

    fig, ax = plt.subplots(figsize=(10, 5))

    sns.histplot(
        df["tavg"].dropna(),
        bins=30,
        kde=True,
        ax=ax
    )

    ax.set_title(
        "Distribution of Average Temperature"
    )

    ax.set_xlabel("Temperature (°C)")
    ax.set_ylabel("Frequency")

    st.pyplot(
        fig,
        width="stretch"
    )

    plt.close(fig)

    # -------------------------------------------------
    # Yearly temperature trends
    # -------------------------------------------------

    display_section_title(
        " Yearly Temperature Trends"
    )

    yearly_temperature = (
        df.groupby(df.index.year)[
            ["tavg", "tmin", "tmax"]
        ]
        .mean()
    )

    yearly_temperature.index.name = "Year"

    yearly_temperature = yearly_temperature.rename(
        columns={
            "tavg": "Average Temperature",
            "tmin": "Minimum Temperature",
            "tmax": "Maximum Temperature"
        }
    )
    yearly_temperature = prepare_chart_data(
        yearly_temperature )
    if not yearly_temperature.empty:

        st.line_chart(
            yearly_temperature,
            width="stretch"
        )
    else:
        st.info("No valid yearly temperature data available.")

    # -------------------------------------------------
    # Monthly temperature analysis
    # -------------------------------------------------

    display_section_title(
        " Monthly Temperature Analysis"
    )

    monthly_temperature = (
        df.groupby(df.index.month)[
            ["tavg", "tmin", "tmax"]
        ]
        .mean()
    )

    monthly_temperature.index = [
        "January",
        "February",
        "March",
        "April",
        "May",
        "June",
        "July",
        "August",
        "September",
        "October",
        "November",
        "December"
    ]

    monthly_temperature = monthly_temperature.rename(
        columns={
            "tavg": "Average",
            "tmin": "Minimum",
            "tmax": "Maximum"
        }
    )
    monthly_temperature = prepare_chart_data(
        monthly_temperature
    )       

    if not monthly_temperature.empty:
        st.line_chart(
            monthly_temperature,
            width="stretch"
        )
    else:
        st.info("No valid monthly temperature data available.")

    # -------------------------------------------------
    # Rainfall analysis
    # -------------------------------------------------

    display_section_title(
        " Rainfall Analysis"
    )

    known_rainfall = df["prcp"].dropna()

    rain_col1, rain_col2, rain_col3 = st.columns(3)

    with rain_col1:

        st.metric(
            "Average Precipitation",
            format_number(
                known_rainfall.mean(),
                2,
                " mm"
            )
        )

    with rain_col2:

        st.metric(
            "Maximum Precipitation",
            format_number(
                known_rainfall.max(),
                2,
                " mm"
            )
        )

    with rain_col3:

        st.metric(
            "Known Rainfall Observations",
            f"{len(known_rainfall):,}"
        )

    monthly_rainfall = (
        df["prcp"]
        .groupby(df.index.month)
        .mean()
    )

    monthly_rainfall.index = [
        "Jan", "Feb", "Mar", "Apr",
        "May", "Jun", "Jul", "Aug",
        "Sep", "Oct", "Nov", "Dec"
    ]

    st.markdown("### Monthly Average Precipitation")

    monthly_rainfall = prepare_chart_data(
        monthly_rainfall  )
    if not monthly_rainfall.empty:

        st.bar_chart(
            monthly_rainfall,
            width="stretch"
        )
    else:
        st.info("No monthly rainfall data available.")
    st.caption(
        "Monthly averages use available precipitation "
        "observations. Missing values are not considered "
        "zero rainfall."
    )

    # -------------------------------------------------
    # Correlation analysis
    # -------------------------------------------------

    display_section_title(
        " Weather Variables Correlation"
    )

    correlation_data = df[
        WEATHER_COLUMNS
    ].corr()

    fig, ax = plt.subplots(figsize=(10, 7))

    sns.heatmap(
        correlation_data,
        annot=True,
        cmap="coolwarm",
        fmt=".2f",
        linewidths=0.5,
        ax=ax
    )

    ax.set_title(
        "Correlation Between Weather Variables"
    )

    st.pyplot(
        fig,
        width="stretch"
    )

    plt.close(fig)

    # -------------------------------------------------
    # Missing values analysis
    # -------------------------------------------------

    display_section_title(
        " Data Quality and Missing Values"
    )

    missing_counts = df[
        WEATHER_COLUMNS
    ].isna().sum()

    missing_percentages = (
        df[WEATHER_COLUMNS]
        .isna()
        .mean()
        .mul(100)
    )

    missing_summary = pd.DataFrame(
        {
            "Missing Values": missing_counts,
            "Missing Percentage (%)": (
                missing_percentages.round(2)
            )
        }
    )

    st.dataframe(
        missing_summary,
        width="stretch"
    )

    fig, ax = plt.subplots(figsize=(10, 5))

    missing_percentages.plot(
        kind="bar",
        ax=ax
    )

    ax.set_title(
        "Missing Values by Weather Variable"
    )

    ax.set_xlabel("Weather Variable")
    ax.set_ylabel("Missing Values (%)")

    ax.tick_params(
        axis="x",
        rotation=45
    )

    st.pyplot(
        fig,
        width="stretch"
    )

    plt.close(fig)

    st.warning(
        "Some historical observations contain missing "
        "weather values. These values are preserved as "
        "unknown rather than automatically interpreted "
        "as zero."
    )

# =====================================================
# 18. MODEL PERFORMANCE PAGE
# =====================================================

elif page == "Model Performance":

    st.header(" Machine Learning Model Performance")

    st.markdown(
        """
        Evaluate the performance of the trained models
        for next-day temperature prediction and
        rainfall classification.
        """
    )

    # -------------------------------------------------
    # Temperature model performance
    # -------------------------------------------------

    st.subheader(" Temperature Prediction Model")

    st.write(
        f"**Selected Model:** {temperature_model_name}"
    )

    st.caption(
        "Evaluation on the chronological test dataset."
    )

    temp_col1, temp_col2, temp_col3 = st.columns(3)

    with temp_col1:
        st.metric("MAE", f"{TEMPERATURE_METRICS['MAE']:.3f} °C")

    with temp_col2:
        st.metric("RMSE", f"{TEMPERATURE_METRICS['RMSE']:.3f} °C")

    with temp_col3:
        st.metric("R² Score", f"{TEMPERATURE_METRICS['R2']:.3f}")

    st.markdown(
        """
        **Metric interpretation**

        - MAE: Average absolute prediction error.
        - RMSE: Penalizes larger prediction errors.
        - R²: Proportion of target variance explained by
          the model.
        """
    )

    # -------------------------------------------------
    # Temperature model comparison
    # -------------------------------------------------

    display_section_title(
        " Temperature Model Comparison"
    )

    if (
        temperature_model_comparison is not None
        and not temperature_model_comparison.empty
    ):

        st.dataframe(
            temperature_model_comparison,
            width="stretch",
            hide_index=True
        )

    elif (
        temperature_comparison is not None
        and not temperature_comparison.empty
    ):

        st.dataframe(
            temperature_comparison,
            width="stretch",
            hide_index=True
        )

    else:

        display_no_data_message(
            "Temperature model comparison file is unavailable."
        )

    # -------------------------------------------------
    # Actual vs predicted temperature
    # -------------------------------------------------

    display_section_title(
        " Actual vs Predicted Temperature"
    )

    if (
        temperature_predictions is not None
        and not temperature_predictions.empty
    ):

        temp_plot = temperature_predictions.copy()

        actual_column = next(
            (
                column
                for column in [
                    "Actual Temperature",
                    "actual",
                    "y_true",
                    "target_tavg"
                ]
                if column in temp_plot.columns
            ),
            None
        )

        predicted_column = next(
            (
                column
                for column in [
                    "Predicted Temperature",
                    "predicted",
                    "y_pred",
                    "prediction"
                ]
                if column in temp_plot.columns
            ),
            None
        )

        if actual_column and predicted_column:

            chart_data = temp_plot[
                [actual_column, predicted_column]
            ].copy()

            chart_data.columns = [
                "Actual Temperature",
                "Predicted Temperature"
            ]

            chart_data = chart_data.apply(
                pd.to_numeric,
                errors="coerce"
            )

            chart_data = chart_data.replace(
                [np.inf, -np.inf],
                np.nan
            )

            chart_data = chart_data.dropna(
                how="any"
            )

            if not chart_data.empty:

                st.line_chart(
                    chart_data,
                    width="stretch"
                )

                # Actual vs predicted scatter plot

                fig, ax = plt.subplots(figsize=(7, 7))

                ax.scatter(
                    chart_data["Actual Temperature"],
                    chart_data["Predicted Temperature"],
                    alpha=0.5
                )

                minimum_value = min(
                    chart_data["Actual Temperature"].min(),
                    chart_data["Predicted Temperature"].min()
                )

                maximum_value = max(
                    chart_data["Actual Temperature"].max(),
                    chart_data["Predicted Temperature"].max()
                )

                ax.plot(
                    [minimum_value, maximum_value],
                    [minimum_value, maximum_value],
                    linestyle="--"
                )

                ax.set_title(
                    "Actual vs Predicted Temperature"
                )

                ax.set_xlabel(
                    "Actual Temperature (°C)"
                )

                ax.set_ylabel(
                    "Predicted Temperature (°C)"
                )

                st.pyplot(
                    fig,
                    width="stretch"
                )

                plt.close(fig)

            else:

                display_no_data_message(
                    "No valid temperature prediction values are available."
                )

        else:

            display_no_data_message(
                "Expected actual/predicted temperature "
                "columns were not found."
            )

    else:

        display_no_data_message(
            "Temperature prediction results are unavailable."
        )

    # -------------------------------------------------
    # Temperature feature importance
    # -------------------------------------------------

    display_section_title(
        " Temperature Feature Importance"
    )

    if (
        temperature_feature_importance is not None
        and not temperature_feature_importance.empty
    ):

        importance_data = (
            temperature_feature_importance.copy()
        )

        numeric_columns = (
            importance_data.select_dtypes(
                include=np.number
            ).columns.tolist()
        )

        feature_column = next(
            (
                column
                for column in [
                    "feature",
                    "Feature",
                    "features"
                ]
                if column in importance_data.columns
            ),
            None
        )

        importance_column = next(
            (
                column
                for column in [
                    "importance",
                    "Importance",
                    "mean_importance",
                    "importance_mean"
                ]
                if column in importance_data.columns
            ),
            numeric_columns[0] if numeric_columns else None
        )

        if feature_column and importance_column:

            importance_data[importance_column] = pd.to_numeric(
                importance_data[importance_column],
                errors="coerce"
            )

            importance_data = importance_data.replace(
                [np.inf, -np.inf],
                np.nan
            )

            importance_data = importance_data.dropna(
                subset=[importance_column]
            )

            importance_data = (
                importance_data
                .sort_values(
                    importance_column,
                    ascending=False
                )
                .head(15)
            )

            if not importance_data.empty:

                importance_chart = (
                    importance_data
                    .set_index(feature_column)[importance_column]
                )

                st.bar_chart(
                    importance_chart,
                    width="stretch"
                )

                st.dataframe(
                    importance_data,
                    width="stretch",
                    hide_index=True
                )

            else:

                display_no_data_message(
                    "No valid temperature feature importance values."
                )

        else:

            st.dataframe(
                importance_data,
                width="stretch",
                hide_index=True
            )

    else:

        display_no_data_message(
            "Temperature feature importance file is unavailable."
        )

    # -------------------------------------------------
    # Rainfall model performance
    # -------------------------------------------------

    display_section_title(
        " Rainfall Classification Model"
    )

    st.write(
        f"**Selected Model:** {rain_model_name}"
    )

    st.caption(
        "Evaluation on the chronological test dataset."
    )

    rain_col1, rain_col2, rain_col3, rain_col4, rain_col5 = (
        st.columns(5)
    )

    with rain_col1:
        st.metric("Accuracy", f"{RAIN_METRICS['Accuracy']:.1%}")

    with rain_col2:
        st.metric("Precision", f"{RAIN_METRICS['Precision']:.1%}")

    with rain_col3:
        st.metric("Recall", f"{RAIN_METRICS['Recall']:.1%}")

    with rain_col4:
        st.metric("F1-Score", f"{RAIN_METRICS['F1']:.1%}")

    with rain_col5:
        st.metric("ROC-AUC", f"{RAIN_METRICS['ROC-AUC']:.3f}")

    st.markdown(
        """
        **Metric interpretation**

        - Accuracy: Overall proportion of correct predictions.
        - Precision: Proportion of predicted rainy days
          that were actually rainy.
        - Recall: Proportion of actual rainy days detected.
        - F1-score: Balance between precision and recall.
        - ROC-AUC: Ability to distinguish rainy and dry days.
        """
    )

    st.info(
        "The rainfall model detects approximately 66.3% "
        "of rainy days in the test dataset. Its precision "
        "of 50.9% indicates that some rainfall predictions "
        "are false alarms."
    )

    # -------------------------------------------------
    # Rain model comparison
    # -------------------------------------------------

    display_section_title(
        " Rainfall Model Comparison"
    )

    if (
        rain_model_comparison is not None
        and not rain_model_comparison.empty
    ):

        st.dataframe(
            rain_model_comparison,
            width="stretch",
            hide_index=True
        )

    elif (
        rain_comparison is not None
        and not rain_comparison.empty
    ):

        st.dataframe(
            rain_comparison,
            width="stretch",
            hide_index=True
        )

    else:

        display_no_data_message(
            "Rainfall model comparison file is unavailable."
        )

    # -------------------------------------------------
    # Confusion matrix
    # -------------------------------------------------

    display_section_title(
        " Rainfall Confusion Matrix"
    )

    if (
        rain_confusion_matrix is not None
        and not rain_confusion_matrix.empty
    ):

        cm_data = rain_confusion_matrix.copy()

        if cm_data.shape == (2, 3):

            cm_values = cm_data.iloc[:, 1:3].apply(
                pd.to_numeric,
                errors="coerce"
            ).to_numpy()

        elif cm_data.shape == (2, 2):

            cm_values = cm_data.apply(
                pd.to_numeric,
                errors="coerce"
            ).to_numpy()

        else:

            cm_values = None

        if (
            cm_values is not None
            and np.isfinite(cm_values).all()
        ):

            fig, ax = plt.subplots(figsize=(7, 5))

            sns.heatmap(
                cm_values,
                annot=True,
                fmt=".0f",
                cmap="Blues",
                xticklabels=[
                    "No Rain",
                    "Rain"
                ],
                yticklabels=[
                    "No Rain",
                    "Rain"
                ],
                ax=ax
            )

            ax.set_title(
                "Rainfall Prediction Confusion Matrix"
            )

            ax.set_xlabel("Predicted Label")
            ax.set_ylabel("Actual Label")

            st.pyplot(
                fig,
                width="stretch"
            )

            plt.close(fig)

            st.caption(
                "Rows represent actual classes and "
                "columns represent predicted classes."
            )

        else:

            st.dataframe(
                rain_confusion_matrix,
                width="stretch"
            )

    else:

        display_no_data_message(
            "Rainfall confusion matrix file is unavailable."
        )

    # -------------------------------------------------
    # Rain feature importance
    # -------------------------------------------------

    display_section_title(
        " Rainfall Feature Importance"
    )

    if (
        rain_feature_importance is not None
        and not rain_feature_importance.empty
    ):

        importance_data = (
            rain_feature_importance.copy()
        )

        numeric_columns = (
            importance_data.select_dtypes(
                include=np.number
            ).columns.tolist()
        )

        feature_column = next(
            (
                column
                for column in [
                    "feature",
                    "Feature",
                    "features"
                ]
                if column in importance_data.columns
            ),
            None
        )

        importance_column = next(
            (
                column
                for column in [
                    "importance",
                    "Importance",
                    "mean_importance",
                    "importance_mean"
                ]
                if column in importance_data.columns
            ),
            numeric_columns[0] if numeric_columns else None
        )

        if feature_column and importance_column:

            importance_data[importance_column] = pd.to_numeric(
                importance_data[importance_column],
                errors="coerce"
            )

            importance_data = importance_data.replace(
                [np.inf, -np.inf],
                np.nan
            )

            importance_data = importance_data.dropna(
                subset=[importance_column]
            )

            importance_data = (
                importance_data
                .sort_values(
                    importance_column,
                    ascending=False
                )
                .head(15)
            )

            if not importance_data.empty:

                importance_chart = (
                    importance_data
                    .set_index(feature_column)[importance_column]
                )

                st.bar_chart(
                    importance_chart,
                    width="stretch"
                )

                st.dataframe(
                    importance_data,
                    width="stretch",
                    hide_index=True
                )

            else:

                display_no_data_message(
                    "No valid rainfall feature importance values."
                )

        else:

            st.dataframe(
                importance_data,
                width="stretch",
                hide_index=True
            )

    else:

        display_no_data_message(
            "Rainfall feature importance file is unavailable."
        )

    # -------------------------------------------------
    # Rainfall threshold information
    # -------------------------------------------------

    display_section_title(
        " Rainfall Classification Threshold"
    )

    st.metric(
        "Selected Rain Threshold",
        f"{rain_threshold:.2f}"
    )

    if (
        rain_threshold_comparison is not None
        and not rain_threshold_comparison.empty
    ):

        st.dataframe(
            rain_threshold_comparison,
            width="stretch",
            hide_index=True
        )

    # -------------------------------------------------
    # Rainfall prediction results
    # -------------------------------------------------

    display_section_title(
        " Rainfall Prediction Results"
    )

    if (
        rain_predictions is not None
        and not rain_predictions.empty
    ):

        st.dataframe(
            rain_predictions.head(100),
            width="stretch",
            hide_index=True
        )

    else:

        display_no_data_message(
            "Rainfall prediction results are unavailable."
        )


# =====================================================
# 19. FOOTER
# =====================================================

st.markdown("---")
st.markdown("TUNIS WEATHER PREDICTION")
st.markdown("Machine Learning Weather Forecasting System")