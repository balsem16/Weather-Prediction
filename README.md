# Tunis Weather Prediction

**Next-day temperature and rainfall prediction for Tunis-Carthage, Tunisia: an end-to-end Machine Learning project, from raw weather data to a web application.**

[![Tests](https://github.com/balsem16/Weather-Prediction/actions/workflows/tests.yml/badge.svg)](https://github.com/balsem16/Weather-Prediction/actions/workflows/tests.yml)
![Python](https://img.shields.io/badge/Python-3.12-3776AB?logo=python&logoColor=white)
![scikit-learn](https://img.shields.io/badge/scikit--learn-1.7-F7931E?logo=scikitlearn&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-backend-009688?logo=fastapi&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![Streamlit](https://img.shields.io/badge/Streamlit-dashboard-FF4B4B?logo=streamlit&logoColor=white)
![License](https://img.shields.io/badge/License-MIT-green)
[![LinkedIn](https://img.shields.io/badge/LinkedIn-Balsam%20Khlil-0A66C2?logo=linkedin&logoColor=white)](https://www.linkedin.com/in/balsam-khlil-635301439)

![Overview](docs/screenshots/overview.png)

## Highlights

- **11+ years of daily data** (Jan 2015 – Dec 2026, 4,376 days) from the Meteostat station Tunis-Carthage (60715), enriched with humidity, dew point and wind direction aggregated from **hourly** observations.
- **Data quality control**: 14 physically impossible minimum temperatures were detected and removed. A sample of them was confirmed against nearby stations.
- **Temperature model**: MAE **0.94 °C**, **15.1% better than the persistence baseline** ("tomorrow = today").
- **Rain model**: ROC-AUC **0.83**, detects **65%** of rainy days.
- **No data leakage**: chronological train / validation / test split, model and threshold selection on validation only, and a single shared feature module for training and serving.
- **Full stack**: FastAPI REST API, React + Tailwind web app, Streamlit dashboard, **14 automated tests** and GitHub Actions CI.

## Results

All metrics are measured on the chronological **test period** (August/October 2024 – December 2026), which was never used for model or threshold selection.

### Next-day average temperature (regression)

| Model | MAE | RMSE | R² |
|---|---:|---:|---:|
| Persistence baseline (tomorrow = today) | 1.107 °C | 1.438 °C | 0.950 |
| **Linear Regression (selected)** | **0.940 °C** | **1.226 °C** | **0.964** |

Candidates: Linear Regression, Ridge, Random Forest, HistGradientBoosting. The model with the lowest **validation** MAE was selected.

### Next-day rain occurrence (classification)

| Model | Accuracy | Precision | Recall | F1 | ROC-AUC |
|---|---:|---:|---:|---:|---:|
| Majority class (always "no rain") | 76.7% | – | 0% | 0% | 0.500 |
| **Logistic Regression (selected, threshold 0.60)** | **77.8%** | **51.9%** | **64.7%** | **57.6%** | **0.827** |

Only ~24% of days are rainy, so accuracy alone is misleading: F1 and ROC-AUC are the main metrics. The decision threshold was tuned on the validation period.

> **Honest limits:** predicting rain from a single station's daily observations is hard. Without satellite or numerical weather model inputs, about half of the rain alerts are false alarms. Official forecasts use far richer data.

## Screenshots

| Prediction | ML Models |
|---|---|
| ![Prediction](docs/screenshots/prediction.png) | ![ML Models](docs/screenshots/ml-models.png) |
| **Temperature** | **Rainfall** |
| ![Temperature](docs/screenshots/temperature.png) | ![Rainfall](docs/screenshots/rainfall.png) |
| **Analytics** | **Streamlit dashboard** |
| ![Analytics](docs/screenshots/analytics.png) | ![Streamlit](docs/screenshots/streamlit.png) |

## Architecture

```text
Meteostat (daily + hourly)
        │  download_weather.py
        ▼
data/raw ──► 02 preprocessing + quality control ──► 03 feature engineering
                                                       │  (src/features/build_features.py)
                                                       ▼
                                   06 / 07 model comparison (validation) ──► models/*.joblib
                                                                                   │
                          ┌────────────────────────────────────────────────────────┤
                          ▼                                                        ▼
              FastAPI backend (backend/api.py)                     Streamlit dashboard
                          │  REST: /api/prediction, /api/metrics
                          ▼
              React frontend (frontend/)
```

## Dataset

- **Source:** [Meteostat](https://meteostat.net/), station **Tunis-Carthage (60715)**
- **Period:** 1 January 2015 – 24 December 2026 (daily)

| Variable | Description | Source |
|---|---|---|
| `tavg`, `tmin`, `tmax` | Average, minimum and maximum temperature (°C) | Daily |
| `prcp` | Precipitation (mm) | Daily |
| `wspd` | Average wind speed (km/h) | Daily |
| `pres` | Sea-level air pressure (hPa) | Daily |
| `rhum` | Mean relative humidity (%) | Hourly, aggregated per day |
| `dwpt` | Mean dew point (°C) | Hourly, aggregated per day |
| `wdir` | Mean wind direction (°, vector average) | Hourly, aggregated per day |

Columns that are almost empty for this station (`snow`, `wpgt`, `tsun`) are removed. Missing values are **not** interpolated, and missing rainfall is **not** treated as zero. Imputation happens inside the ML pipelines, fitted on training data only.

*Meteostat may combine station observations with model data to fill gaps.*

### Data quality control

Some days had a minimum temperature far below the daily mean (e.g. 11/02/2018: `tavg` 8.9 °C, `tmin` −6.5 °C). A value of `tmin` is set to missing when:

1. `tavg − tmin > 12 °C` (normal days stay below 10 °C, and no valid day lies between 8.2 and 12 °C), **and**
2. `tmin` is more than 5 °C below the day's mean dew point, which is physically implausible.

This flags 14 days (logged in `data/processed/tmin_quality_flags.csv`). For a sample of them, the synoptic observations of Carthage and nearby stations (`data/source_check/`) show minimum temperatures of 6–10 °C, which confirms the errors.

## Methodology

The full pipeline is in the [`notebooks/`](notebooks) folder, with outputs and figures saved in each notebook.

1. **Collection:** `download_weather.py` downloads daily and hourly data from Meteostat.
2. **Exploratory analysis:** trends, seasonality, distributions and correlations (`reports/figures/`).
3. **Preprocessing:** date continuity checks, removal of empty columns and quality control.
4. **Feature engineering:** shared module `src/features/build_features.py`:
   - calendar features of the target day (month, day of year as sin/cos, season)
   - current values and lags (1, 2, 3, 7 days) of every variable
   - rolling means of temperature (3/7/30 days) and the 7-day precipitation sum
   - dynamics: pressure change (1 and 3 days), temperature range, day-to-day change, anomaly versus the 30-day mean, rainy days in the last week
   - humidity: dew point depression (`tavg − dwpt`), humidity change
   - wind direction encoded as sine and cosine
5. **Chronological split:** 64% train, 16% validation, 20% test, with no shuffling.
6. **Model selection** on validation (and threshold tuning for rain), then a single evaluation on test.
7. **Serving:** the FastAPI backend and the Streamlit dashboard rebuild features with the **same module** used in training.

## Project Structure

```text
Weather-Prediction/
├── backend/api.py                 # FastAPI: predictions + metrics
├── dashboard/app.py               # Streamlit dashboard
├── frontend/                      # React + Vite + Tailwind web app
│   ├── src/pages/                 # Overview, Prediction, Temperature, Rainfall, Analytics, ML Models
│   └── public/data/               # Dataset used by the charts
├── notebooks/                     # Jupyter notebooks, run in order
│   ├── 01_exploratory_data_analysis.ipynb
│   ├── 02_data_preprocessing.ipynb
│   ├── 03_feature_engineering.ipynb
│   ├── 04_temperature_prediction.ipynb   # Random Forest experiment
│   ├── 05_rain_prediction.ipynb          # Random Forest experiment
│   ├── 06_temperature_model_comparison.ipynb
│   └── 07_rain_model_comparison.ipynb
├── src/
│   ├── features/build_features.py # Shared feature engineering
│   └── models/prediction.py       # Model loading and next-day prediction
├── data/
│   ├── raw/                       # Meteostat downloads
│   ├── processed/                 # Cleaned data, features, evaluation results
│   └── source_check/              # Manual audit against nearby stations
├── models/                        # Selected models + metadata (threshold, names)
├── reports/figures/               # EDA figures
├── tests/                         # pytest: features + API
├── docs/screenshots/
├── download_weather.py
└── requirements.txt
```

## Getting Started

**Requirements:** Python 3.10+ and Node.js 20+.

```bash
git clone https://github.com/balsem16/Weather-Prediction.git
cd Weather-Prediction

python -m venv venv
# Windows: .\venv\Scripts\Activate.ps1
# macOS / Linux: source venv/bin/activate
pip install -r requirements.txt
```

### Web application (React + FastAPI)

```bash
# Terminal 1: API (from the project root)
uvicorn backend.api:app --reload
# → http://127.0.0.1:8000/docs

# Terminal 2: frontend
cd frontend
npm install
npm run dev
# → http://localhost:5173
```

To use another API address, copy `frontend/.env.example` to `frontend/.env` and edit `VITE_API_URL`.

### Streamlit dashboard

```bash
streamlit run dashboard/app.py
# → http://localhost:8501
```

### API endpoints

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/health` | Health check and loaded models |
| GET | `/api/prediction/next-day` | Prediction for the day after the last observation |
| POST | `/api/prediction/custom` | What-if simulation with custom observations |
| GET | `/api/metrics` | Test metrics, confusion matrix and dataset period |

Example body for `/api/prediction/custom`. `rhum`, `dwpt` and `wdir` are optional; invalid values return HTTP 422.

```json
{ "tavg": 14, "tmin": 10, "tmax": 18, "prcp": 5, "wspd": 20, "pres": 1005, "rhum": 90 }
```

### Tests

```bash
pytest
```

The tests check next-day targets, the absence of future leakage in the features, lags and rolling windows, the circular encoding of wind direction, and every API endpoint (including input validation). They run automatically on every push with GitHub Actions, together with the frontend lint and build.

## Updating the Data and Retraining

```bash
python download_weather.py
jupyter nbconvert --to notebook --execute --inplace notebooks/02_data_preprocessing.ipynb
jupyter nbconvert --to notebook --execute --inplace notebooks/03_feature_engineering.ipynb
jupyter nbconvert --to notebook --execute --inplace notebooks/06_temperature_model_comparison.ipynb
jupyter nbconvert --to notebook --execute --inplace notebooks/07_rain_model_comparison.ipynb
```

You can also open the notebooks with `jupyter lab` and use **Run All**, in order.

Then copy `data/processed/tunis_weather_cleaned.csv` to `frontend/public/data/tunis_weather.csv` and restart the API. The metrics shown in the React app and in Streamlit are read from the evaluation files, so they update automatically.

## Important Note

The prediction is made for the day after the last observation in the dataset (currently **25 December 2026**). It is only as recent as the last run of `download_weather.py`. This is a machine learning project, **not an official weather forecast**.

## Tech Stack

**Data & ML:** Python, Pandas, NumPy, scikit-learn, Joblib, Meteostat · **Visualization:** Matplotlib, Seaborn, Recharts · **Backend:** FastAPI, Pydantic, Uvicorn · **Frontend:** React, Vite, Tailwind CSS, Lucide · **Dashboard:** Streamlit · **Quality:** pytest, oxlint, GitHub Actions

## Author

**Balsam Khlil**, Data Science and Artificial Intelligence Engineering student, TEK-UP University.

[LinkedIn](https://www.linkedin.com/in/balsam-khlil-635301439) · [GitHub](https://github.com/balsem16)

## License

[MIT](LICENSE)
