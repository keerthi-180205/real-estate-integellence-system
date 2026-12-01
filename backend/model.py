"""Prediction logic shared by the API and the training script, so both behave identically."""

import numpy as np
import pandas as pd


def add_coordinates(frame: pd.DataFrame, coordinates: dict) -> pd.DataFrame:
    """Adds the sector's latitude and longitude. Sectors without them stay empty."""
    unknown = (np.nan, np.nan)
    located = [coordinates.get(sector, unknown) for sector in frame["sector"]]
    return frame.assign(latitude=[lat for lat, _ in located], longitude=[lon for _, lon in located])


def predict_prices(bundle: dict, frame: pd.DataFrame) -> pd.DataFrame:
    """Returns the estimate and its calibrated range, in crores, for each row."""
    located = add_coordinates(frame, bundle["coordinates"])

    # Every model was trained on log1p(price), so transform the outputs back.
    price = np.expm1(bundle["price_model"].predict(located))
    low = np.expm1(bundle["low_model"].predict(located) - bundle["widening"])
    high = np.expm1(bundle["high_model"].predict(located) + bundle["widening"])

    # The estimate always lies inside its range, and a price is never negative.
    return pd.DataFrame({
        "price": price,
        "low": np.clip(np.minimum(low, price), 0, None),
        "high": np.maximum(high, price),
    })
