"""Trains the price model and its range, evaluates them and saves the result.

Run from the project root:  python -m scripts.train_model
Writes models/price_model.pkl (used by the API) and models/metrics.json.
"""

import json
import pickle
from pathlib import Path

import category_encoders as ce
import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import RandomForestRegressor
from sklearn.linear_model import LinearRegression
from sklearn.metrics import mean_absolute_error, r2_score
from sklearn.model_selection import KFold, train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, OrdinalEncoder, StandardScaler
from xgboost import XGBRegressor

from backend.model import add_coordinates, predict_prices

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
MODELS = ROOT / "models"

SEED = 42
# Share of actual prices the range is designed to contain.
RANGE_LEVEL = 0.8

NUMERIC = ["bedRoom", "bathroom", "built_up_area", "servant room", "store room"]
COORDINATES = ["latitude", "longitude"]
ORDINAL = ["property_type", "balcony", "agePossession", "furnishing_type", "luxury_category", "floor_category"]

# Chosen earlier by randomised search (see notebook/model-selection.ipynb).
POINT_PARAMS = dict(
    n_estimators=500, learning_rate=0.05, max_depth=8, min_child_weight=3,
    subsample=0.9, colsample_bytree=0.9, reg_alpha=0.01, reg_lambda=1, random_state=SEED,
)
# Shallower trees suit the range, which only has to follow the broad spread of prices.
RANGE_PARAMS = dict(n_estimators=500, learning_rate=0.03, max_depth=4, min_child_weight=3,
                    subsample=0.9, colsample_bytree=0.9, random_state=SEED)


def load_data() -> tuple[pd.DataFrame, pd.Series]:
    data = pd.read_csv(DATA / "gurgaon_properties_post_feature_selection_v2.csv")
    data["furnishing_type"] = data["furnishing_type"].replace(
        {0.0: "unfurnished", 1.0: "semi furnished", 2.0: "fully furnished"}
    )
    return data.drop(columns="price"), data["price"]


def load_coordinates() -> dict[str, tuple[float, float]]:
    table = pd.read_csv(DATA / "latlong.csv")
    # Stored as text such as "28.3663° N, 76.9456° E".
    parts = table["coordinates"].str.extract(r"([\d.]+)\D+?([\d.]+)").astype(float)
    return {sector: (lat, lon) for sector, lat, lon in zip(table["sector"], parts[0], parts[1])}


def build_pipeline(model, numeric: list[str]) -> Pipeline:
    preprocessor = ColumnTransformer([
        ("num", StandardScaler(), numeric),
        ("cat", OrdinalEncoder(), ORDINAL),
        ("cat1", OneHotEncoder(drop="first", sparse_output=False), ["agePossession"]),
        ("target_enc", ce.TargetEncoder(), ["sector"]),
    ])
    return Pipeline([("preprocessor", preprocessor), ("model", model)])


def cross_validate(model_factory, numeric, X, y) -> np.ndarray:
    """Per-fold (MAE, R2) on price, from 10-fold cross-validation."""
    scores = []
    for train, test in KFold(10, shuffle=True, random_state=SEED).split(X):
        pipeline = build_pipeline(model_factory(), numeric).fit(X.iloc[train], np.log1p(y.iloc[train]))
        predicted = np.expm1(pipeline.predict(X.iloc[test]))
        scores.append((mean_absolute_error(y.iloc[test], predicted), r2_score(y.iloc[test], predicted)))
    return np.array(scores)


def fit_range(X, log_y):
    """Quantile models for the low and high ends, widened until they cover the target share.

    The widening is measured on predictions for rows each model did not train on
    (cross-conformal calibration), using the training split only.
    """
    tail = (1 - RANGE_LEVEL) / 2
    numeric = NUMERIC + COORDINATES

    def quantile_pipeline(alpha):
        model = XGBRegressor(objective="reg:quantileerror", quantile_alpha=alpha, **RANGE_PARAMS)
        return build_pipeline(model, numeric)

    misses = np.empty(len(X))
    for train, held in KFold(10, shuffle=True, random_state=SEED).split(X):
        low = quantile_pipeline(tail).fit(X.iloc[train], log_y.iloc[train]).predict(X.iloc[held])
        high = quantile_pipeline(1 - tail).fit(X.iloc[train], log_y.iloc[train]).predict(X.iloc[held])
        # How far outside the range each actual price fell (negative means inside).
        misses[held] = np.maximum(low - log_y.iloc[held], log_y.iloc[held] - high)

    level = min(np.ceil((len(misses) + 1) * RANGE_LEVEL) / len(misses), 1.0)
    widening = float(np.quantile(misses, level, method="higher"))
    return quantile_pipeline(tail).fit(X, log_y), quantile_pipeline(1 - tail).fit(X, log_y), widening


def by_price(actual, predicted, low, high) -> list[dict]:
    rows = []
    for start, end, label in [(0, 1, "Under 1"), (1, 2, "1-2"), (2, 3, "2-3"), (3, 5, "3-5"), (5, np.inf, "5 and above")]:
        mask = (actual >= start) & (actual < end)
        rows.append({
            "range_cr": label,
            "listings": int(mask.sum()),
            "mae_cr": float(mean_absolute_error(actual[mask], predicted[mask])),
            "coverage": float(np.mean((actual[mask] >= low[mask]) & (actual[mask] <= high[mask]))),
            "median_width_cr": float(np.median(high[mask] - low[mask])),
        })
    return rows


def main():
    X, y = load_data()
    coordinates = load_coordinates()
    located = add_coordinates(X, coordinates)

    X_train, X_test, y_train, y_test = train_test_split(located, y, test_size=0.2, random_state=SEED)
    log_train = np.log1p(y_train)

    price_model = build_pipeline(XGBRegressor(**POINT_PARAMS), NUMERIC + COORDINATES).fit(X_train, log_train)
    # The same model without coordinates, to measure what they add.
    without = build_pipeline(XGBRegressor(**POINT_PARAMS), NUMERIC).fit(X_train, log_train)
    low_model, high_model, widening = fit_range(X_train, log_train)

    bundle = {
        "price_model": price_model,
        "low_model": low_model,
        "high_model": high_model,
        "widening": widening,
        "coordinates": coordinates,
        "range_level": RANGE_LEVEL,
    }

    result = predict_prices(bundle, X_test)
    actual = y_test.to_numpy()
    price, low, high = (result[column].to_numpy() for column in ("price", "low", "high"))
    baseline = np.expm1(without.predict(X_test))
    covered = (actual >= low) & (actual <= high)

    held_out = {
        "train_rows": len(X_train),
        "test_rows": len(X_test),
        "mae_cr": float(mean_absolute_error(actual, price)),
        "mae_cr_without_coordinates": float(mean_absolute_error(actual, baseline)),
        "median_error_cr": float(np.median(np.abs(actual - price))),
        "mape": float(np.mean(np.abs(actual - price) / actual)),
        "r2_log": float(r2_score(np.log1p(actual), np.log1p(price))),
        "r2_price": float(r2_score(actual, price)),
        "mean_price_cr": float(actual.mean()),
        "median_price_cr": float(np.median(actual)),
        "range_coverage": float(covered.mean()),
        "range_median_width_cr": float(np.median(high - low)),
        "fixed_range_coverage": float(np.mean(np.abs(actual - baseline) <= 0.25)),
        "by_price": by_price(actual, price, low, high),
    }
    bundle["test_coverage"] = held_out["range_coverage"]

    xgb = lambda: XGBRegressor(**POINT_PARAMS)
    folds = {
        "XGBoost": cross_validate(xgb, NUMERIC + COORDINATES, located, y),
        "XGBoost without coordinates": cross_validate(xgb, NUMERIC, located, y),
        "Random Forest": cross_validate(
            lambda: RandomForestRegressor(random_state=SEED), NUMERIC + COORDINATES, located, y),
        # Linear models cannot take empty values, so they are compared without coordinates.
        "Linear Regression (no coordinates)": cross_validate(LinearRegression, NUMERIC, located, y),
    }
    improved = folds["XGBoost"][:, 0] < folds["XGBoost without coordinates"][:, 0]
    metrics = {
        "held_out": held_out,
        "cross_validation": {
            name: {"mae_cr": float(scores[:, 0].mean()), "r2_price": float(scores[:, 1].mean())}
            for name, scores in folds.items()
        },
        "folds_improved_by_coordinates": int(improved.sum()),
    }

    MODELS.mkdir(exist_ok=True)
    with open(MODELS / "price_model.pkl", "wb") as file:
        pickle.dump(bundle, file)
    (MODELS / "metrics.json").write_text(json.dumps(metrics, indent=2) + "\n")
    print(json.dumps(metrics, indent=2))


if __name__ == "__main__":
    main()
