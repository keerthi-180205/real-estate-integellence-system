"""API for price prediction, market analytics and apartment recommendations.

Run from the project root:  uvicorn backend.main:app --reload
"""

import ast
import pickle
import re
from functools import lru_cache
from pathlib import Path
from typing import Literal

import numpy as np
import pandas as pd
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field
from scipy.stats import gaussian_kde
from sklearn.metrics.pairwise import euclidean_distances
from wordcloud import WordCloud

from backend.model import predict_prices

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
FRONTEND = ROOT / "frontend" / "dist"

OVERALL = "Overall"


def load_pickle(path: Path):
    # Only ever used on the model and data files that ship with this repository.
    with open(path, "rb") as file:
        return pickle.load(file)


def natural_key(text: str):
    return [int(part) if part.isdigit() else part for part in re.split(r"(\d+)", text)]


# --------------------------------------------------
# Data, loaded once at startup
# --------------------------------------------------

inputs_df = load_pickle(ROOT / "df.pkl")
# Built by scripts/train_model.py
model = load_pickle(ROOT / "models" / "price_model.pkl")
location_df = load_pickle(DATA / "location_distance.pkl")
all_feature_text = load_pickle(DATA / "feature_text.pkl")

market_df = pd.read_csv(DATA / "data-viz1.csv")
for column in ("latitude", "longitude"):
    market_df[column] = pd.to_numeric(market_df[column], errors="coerce")
market_df = market_df.dropna(subset=["latitude", "longitude"])


def build_sector_features() -> dict[str, str]:
    listings = pd.read_csv(DATA / "gurgaon_properties_cleaned_v1.csv", usecols=["sector", "features"])
    collected: dict[str, list[str]] = {}

    for sector, features in listings.itertuples(index=False):
        if pd.isna(features):
            continue
        try:
            items = ast.literal_eval(features)
        except (ValueError, SyntaxError):
            continue
        if isinstance(items, list):
            collected.setdefault(str(sector).lower().strip(), []).append(" ".join(items))

    return {sector: " ".join(texts) for sector, texts in collected.items()}


sector_features = build_sector_features()


def unique_values(column: str) -> list:
    return sorted(inputs_df[column].unique().tolist(), key=lambda value: natural_key(str(value)))


# API field name -> model column name
CHOICE_FIELDS = {
    "property_type": "property_type",
    "sector": "sector",
    "bedrooms": "bedRoom",
    "bathrooms": "bathroom",
    "balconies": "balcony",
    "property_age": "agePossession",
    "furnishing": "furnishing_type",
    "luxury_category": "luxury_category",
    "floor_category": "floor_category",
}
choices = {field: unique_values(column) for field, column in CHOICE_FIELDS.items()}


app = FastAPI(title="Gurgaon Real Estate Hub API", version="1.0.0")
app.add_middleware(GZipMiddleware, minimum_size=1000)


@app.get("/api/health")
def health():
    return {"status": "ok"}


# --------------------------------------------------
# Price prediction
# --------------------------------------------------

class Property(BaseModel):
    property_type: str
    sector: str
    bedrooms: float
    bathrooms: float
    balconies: str
    property_age: str
    built_up_area: float = Field(gt=0, le=100_000, description="Square feet")
    servant_room: bool
    store_room: bool
    furnishing: str
    luxury_category: str
    floor_category: str


@app.get("/api/options")
def options():
    area = inputs_df["built_up_area"]
    return {**choices, "built_up_area": {"min": float(area.min()), "max": float(area.max())}}


@app.post("/api/predict")
def predict(prop: Property):
    values = prop.model_dump()
    for field, allowed in choices.items():
        if values[field] not in allowed:
            raise HTTPException(422, f"Unknown value for {field}: {values[field]!r}")

    row = {column: values[field] for field, column in CHOICE_FIELDS.items()}
    row["built_up_area"] = prop.built_up_area
    row["servant room"] = float(prop.servant_room)
    row["store room"] = float(prop.store_room)
    frame = pd.DataFrame([row], columns=inputs_df.columns)

    result = predict_prices(model, frame).iloc[0]
    return {
        "price_cr": float(result["price"]),
        "low_cr": float(result["low"]),
        "high_cr": float(result["high"]),
        # Share of actual prices the range aims to contain, and what it did on test listings.
        "range_level": model["range_level"],
        "test_coverage": model["test_coverage"],
    }


# --------------------------------------------------
# Analytics
# --------------------------------------------------

def sector_slice(sector: str) -> pd.DataFrame:
    if sector == OVERALL:
        return market_df
    subset = market_df[market_df["sector"] == sector]
    if subset.empty:
        raise HTTPException(404, f"Unknown sector: {sector}")
    return subset


@app.get("/api/analytics/sectors")
def sectors():
    grouped = market_df.groupby("sector", as_index=False).agg(
        price=("price", "mean"),
        price_per_sqft=("price_per_sqft", "mean"),
        built_up_area=("built_up_area", "mean"),
        latitude=("latitude", "mean"),
        longitude=("longitude", "mean"),
        listings=("price", "size"),
    )
    records = grouped.to_dict("records")
    return sorted(records, key=lambda record: natural_key(record["sector"]))


@lru_cache(maxsize=256)
def word_frequencies(sector: str | None) -> tuple[tuple[str, int], ...]:
    text = sector_features[sector] if sector else all_feature_text
    frequencies = WordCloud(stopwords={"s", "sq", "ft", "nan"}).process_text(text)
    return tuple(sorted(frequencies.items(), key=lambda item: -item[1])[:150])


@app.get("/api/analytics/wordcloud")
def wordcloud(sector: str | None = None):
    key = sector.lower().strip() if sector else None
    found = bool(key and sector_features.get(key, "").strip())
    words = word_frequencies(key if found else None)
    return {
        "sector": sector if found else None,
        "words": [{"name": word, "value": count} for word, count in words],
    }


@app.get("/api/analytics/area-price")
def area_price(property_type: Literal["flat", "house"] = "flat"):
    subset = market_df[market_df["property_type"] == property_type]
    return subset[["built_up_area", "price", "bedRoom", "sector"]].to_dict("records")


@app.get("/api/analytics/bhk")
def bhk_distribution(sector: str = OVERALL):
    counts = sector_slice(sector)["bedRoom"].value_counts().sort_index()
    return [{"bedrooms": int(bedrooms), "count": int(count)} for bedrooms, count in counts.items()]


@app.get("/api/analytics/bhk-price")
def bhk_price(sector: str = OVERALL):
    subset = sector_slice(sector)
    result = []

    for bedrooms, group in subset[subset["bedRoom"] <= 4].groupby("bedRoom"):
        prices = np.sort(group["price"].to_numpy())
        # "hazen" matches the quartiles Plotly draws, as in the original dashboard.
        q1, median, q3 = np.percentile(prices, [25, 50, 75], method="hazen")
        reach = 1.5 * (q3 - q1)
        inside = prices[(prices >= q1 - reach) & (prices <= q3 + reach)]
        result.append({
            "bedrooms": int(bedrooms),
            "count": int(prices.size),
            "low": float(inside.min()),
            "q1": float(q1),
            "median": float(median),
            "q3": float(q3),
            "high": float(inside.max()),
            "outliers": prices[(prices < inside.min()) | (prices > inside.max())].tolist(),
        })

    return result


@app.get("/api/analytics/price-distribution")
def price_distribution():
    result = {}

    for property_type in ("house", "flat"):
        prices = market_df.loc[market_df["property_type"] == property_type, "price"].to_numpy()

        # Freedman-Diaconis bins, capped at 50.
        edges = np.histogram_bin_edges(prices, bins="fd")
        if edges.size > 51:
            edges = np.histogram_bin_edges(prices, bins=50)
        density, edges = np.histogram(prices, bins=edges, density=True)

        kde = gaussian_kde(prices)
        spread = 3 * float(np.sqrt(kde.covariance[0, 0]))
        grid = np.linspace(max(prices.min() - spread, 0), prices.max() + spread, 300)

        result[property_type] = {
            "bins": [
                {"start": float(start), "end": float(end), "density": float(value)}
                for start, end, value in zip(edges[:-1], edges[1:], density)
            ],
            "curve": [[float(x), float(y)] for x, y in zip(grid, kde(grid))],
        }

    return result


# --------------------------------------------------
# Recommendations
# --------------------------------------------------

@app.get("/api/recommend/locations")
def locations():
    return sorted(location_df.columns.tolist())


def require_location(location: str):
    if location not in location_df.columns:
        raise HTTPException(404, f"Unknown location: {location}")


@app.get("/api/recommend/nearby")
def nearby(location: str, radius_km: float = Query(5.0, ge=0)):
    require_location(location)
    distances = location_df[location]
    within = distances[distances <= radius_km * 1000].sort_values()
    return [{"name": name, "distance_km": round(float(metres) / 1000, 2)} for name, metres in within.items()]


@app.get("/api/recommend/similar")
def similar(apartment: str, location: str):
    require_location(location)
    if apartment not in location_df.index:
        raise HTTPException(404, f"Unknown apartment: {apartment}")

    # Apartments whose distances to every landmark are closest to the selected one.
    scores = pd.Series(
        euclidean_distances(location_df.loc[[apartment]], location_df)[0],
        index=location_df.index,
    )
    # Drop the apartment by name: with tied scores it is not always first in the list.
    closest = scores.sort_values().drop(apartment).head(5)
    return [
        {"name": name, "distance_km": round(float(location_df.loc[name, location]) / 1000, 2)}
        for name in closest.index
    ]


# --------------------------------------------------
# Built frontend (production)
# --------------------------------------------------

if FRONTEND.is_dir():

    @app.get("/{path:path}", include_in_schema=False)
    def frontend(path: str):
        if path.startswith("api/"):
            raise HTTPException(404, "Not found")
        requested = (FRONTEND / path).resolve()
        if requested.is_file() and requested.is_relative_to(FRONTEND):
            return FileResponse(requested)
        return FileResponse(FRONTEND / "index.html")
