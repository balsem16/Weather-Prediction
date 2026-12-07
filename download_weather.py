"""
Download Tunis-Carthage weather data from Meteostat.

- Daily data (tavg, tmin, tmax, prcp, wspd, pres, ...) from 2015-01-01
  up to yesterday.
- Hourly data from the same station, aggregated per day, to add
  variables that the daily endpoint does not provide:
    rhum  : mean relative humidity (%)
    dwpt  : mean dew point (°C)
    wdir  : mean wind direction (degrees, vector average)

Output: data/raw/tunis_weather_daily.csv

Usage (from the project root):
    python download_weather.py
"""

from datetime import datetime, timedelta
from pathlib import Path

import numpy as np
import pandas as pd
from meteostat import Daily, Hourly


STATION_ID = "60715"  # Tunis-Carthage
START = datetime(2015, 1, 1)
END = datetime.combine(
    datetime.now().date() - timedelta(days=1),
    datetime.min.time(),
)

PROJECT_ROOT = Path(__file__).resolve().parent
RAW_PATH = PROJECT_ROOT / "data" / "raw"
RAW_PATH.mkdir(parents=True, exist_ok=True)
OUTPUT_FILE = RAW_PATH / "tunis_weather_daily.csv"


def aggregate_hourly(hourly):
    """Aggregate hourly observations into daily values."""

    hourly = hourly.copy()

    # Vector average for wind direction (0° and 360° are the same).
    radians = np.deg2rad(hourly["wdir"])
    hourly["wdir_sin"] = np.sin(radians)
    hourly["wdir_cos"] = np.cos(radians)

    daily = hourly.resample("D").agg({
        "rhum": "mean",
        "dwpt": "mean",
        "wdir_sin": "mean",
        "wdir_cos": "mean",
    })

    # Require at least 12 hourly humidity observations per day.
    counts = hourly["rhum"].resample("D").count()
    daily.loc[counts < 12, ["rhum", "dwpt"]] = np.nan

    wdir = np.rad2deg(
        np.arctan2(daily["wdir_sin"], daily["wdir_cos"])
    ).round(1) % 360
    daily["wdir"] = wdir.where(daily["wdir_sin"].notna())

    return daily[["rhum", "dwpt", "wdir"]].round(1)


def main():
    print(f"Station: {STATION_ID} (Tunis-Carthage)")
    print(f"Period : {START.date()} -> {END.date()}")

    print("\nDownloading daily data...")
    daily = Daily(STATION_ID, START, END).fetch()
    print(f"Daily rows: {len(daily)}")

    print("\nDownloading hourly data (can take a minute)...")
    hourly = Hourly(STATION_ID, START, END + timedelta(hours=23)).fetch()
    print(f"Hourly rows: {len(hourly)}")

    hourly_daily = aggregate_hourly(hourly)

    # The daily endpoint returns wdir empty for this station:
    # replace it with the value computed from hourly data.
    data = daily.drop(columns=["wdir"], errors="ignore").join(
        hourly_daily, how="left"
    )
    data.index.name = "time"

    data.to_csv(OUTPUT_FILE)

    print(f"\nSaved: {OUTPUT_FILE}")
    print(f"Shape: {data.shape}")
    print(f"Last date: {data.index.max().date()}")
    print("\nMissing values (%):")
    print((data.isna().mean() * 100).round(1))


if __name__ == "__main__":
    main()
