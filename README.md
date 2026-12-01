# 🏠 Gurgaon Real Estate Hub

A web app for the Gurgaon property market: estimate a property's price, explore market analytics and discover similarly located apartments. The interface is built with React, and a FastAPI service runs the machine learning model.

## Problem

Asking prices in Gurgaon vary widely with sector, size and property features, which makes it hard to judge what a home should cost. This project estimates a property's price from 12 inputs, shows how the market differs between sectors and suggests comparable apartments.

## Data

The data is a publicly shared set of Gurgaon residential listings from [99acres](https://www.99acres.com) that is also used in a popular course project. It was not collected for this repository. It is a fixed snapshot of asking prices, so estimates do not reflect current market rates.

| Stage | File in `data/` | Rows |
|---|---|---|
| Flats and houses, cleaned and merged | `gurgoan_properties.csv` | 3,955 |
| After basic cleaning | `gurgaon_properties_cleaned_v1.csv` | 3,876 |
| After feature engineering | `gurgaon_properties_cleaned_v2.csv` | 3,863 |
| After outlier treatment and filling missing values | `gurgaon_properties_missing_value_imputation.csv` | 3,739 |
| **Training data**, after feature selection | `gurgaon_properties_post_feature_selection_v2.csv` | **3,554** |

The training data covers 104 sectors and locations.

## Model

- **Price estimate:** XGBoost regressor (500 trees, learning rate 0.05, maximum depth 8), with settings first chosen by randomised search.
- **Inputs:** the 12 property fields, plus the sector's latitude and longitude from `data/latlong.csv`. Three of the 104 sectors and locations have no coordinates; XGBoost handles the missing values.
- **Target:** `log1p(price)`, converted back to crore for display.
- **Preprocessing:** numeric features are scaled, categories are ordinal encoded, property age is also one-hot encoded and sector is target encoded. These steps sit inside a scikit-learn pipeline, so they are fitted on training data only.
- **Price range:** two XGBoost quantile models predict the low and high ends. The range is then adjusted using predictions on training rows each model had not seen (cross-conformal calibration), aiming to contain the actual price 80% of the time.

Retrain and re-evaluate with:

```bash
python -m scripts.train_model
```

This writes `models/price_model.pkl`, used by the API, and `models/metrics.json`, the source of the numbers below.

## Results

Measured on 711 held-out listings (20% split, `random_state=42`). The models were trained on the other 2,843.

| Metric | Without coordinates | **Current model** |
|---|---|---|
| Mean absolute error (MAE) | ₹46.1 lakh | **₹44.7 lakh** |
| MAE in 10-fold cross-validation | ₹47.8 lakh | **₹45.8 lakh** |

Adding coordinates lowered MAE in all 10 cross-validation folds. The current model also has:

| Metric | Value |
|---|---|
| Median absolute error | ₹15 lakh |
| Mean absolute percentage error | 17.4% |
| R² on log price | 0.92 |
| R² on price in rupees | 0.85 |

For scale, the average price in the held-out set is ₹2.44 crore and the median is ₹1.45 crore.

### Price range

| Range | Contains the actual price | Median width |
|---|---|---|
| Earlier fixed range (estimate ± ₹0.25 crore) | 61% | ₹0.50 crore |
| **Calibrated range** | **82%** | **₹0.98 crore** |

The wider range reflects how uncertain the estimates really are.

### By actual price

| Actual price | Listings | MAE | Range contains price | Median range width |
|---|---|---|---|---|
| Under ₹1 crore | 187 | ₹13 lakh | 75% | ₹0.57 crore |
| ₹1–2 crore | 271 | ₹20 lakh | 89% | ₹0.87 crore |
| ₹2–3 crore | 101 | ₹33 lakh | 85% | ₹1.39 crore |
| ₹3–5 crore | 61 | ₹81 lakh | 85% | ₹2.26 crore |
| ₹5 crore and above | 91 | ₹1.72 crore | 70% | ₹4.35 crore |

### Model comparison

10-fold cross-validation on all 3,554 rows with a log price target. R² is on price in crore.

| Model | MAE | R² |
|---|---|---|
| **XGBoost (tuned)** | **₹45.8 lakh** | **0.837** |
| Random Forest (default settings) | ₹46.2 lakh | 0.834 |
| Linear Regression (without coordinates) | ₹72.0 lakh | 0.615 |

XGBoost and Random Forest are very close. Only XGBoost was tuned, using part of this data.

## What differs from the course project

The dataset and overall modelling workflow follow the course project. This repository differs in these ways:

- **Location features:** sector coordinates as model inputs, which lowered cross-validated MAE by about 4%.
- **Price range:** a calibrated range that varies with the property, in place of a fixed width.
- **Web app:** a React and TypeScript interface with a FastAPI service, in place of Streamlit.
- **Deployment:** a single Docker image with pinned library versions, and a script that retrains the model.
- **Input checks:** the API rejects unknown categories and impossible areas.

## Known limitations

- **Expensive homes:** error rises sharply above ₹3 crore, and above ₹5 crore the range contains the actual price only 70% of the time.
- **Wide ranges:** the 80% target applies across all listings, not to every sector or price band.
- **Evaluation:** outlier treatment, missing-value filling and feature selection were done before the train/test split, and coordinates were chosen after comparing feature sets on this data, so results may be somewhat optimistic.
- **Recommendations:** they use landmark distances only. Missing distances are stored as 54 km, which produces many ties and weak suggestions. The notebook's combined similarity score (facilities, price details and location) is not used by the app.
- **Notebooks:** several expect data files in other locations, and one raw input (`houses.csv`) is not included, so they do not run end to end as they are. `notebook/pipeline.pkl` is the earlier model and is no longer used by the app.

## Features

### 🔮 Price prediction
Enter the sector, property type, bedrooms, bathrooms, balconies, property age, built-up area, servant room, store room, furnishing, luxury category and floor category to get an estimated price and a calibrated price range.

### 📊 Analytics dashboard
- **Price map:** sectors coloured by average price per sqft, with average price and built-up area.
- **Feature word cloud:** the most common property features, overall or for a sector picked on the map.
- **Area vs price:** scatter plot for flats or houses, coloured by number of bedrooms.
- **BHK distribution:** share of listings by number of bedrooms, overall or by sector.
- **BHK price comparison:** box plots of price for 1 to 4 BHK homes.
- **Price distribution:** houses against flats.

### 🏢 Apartment recommendations
- List the apartments within a chosen radius of a landmark.
- Pick one to see the five apartments whose distances to all landmarks are closest to its own (Euclidean distance).

## Technology

| Part | Tools |
|---|---|
| Frontend | React, TypeScript, Vite, Tailwind CSS, Apache ECharts, Leaflet, Lucide icons |
| API | FastAPI, Uvicorn |
| Machine learning and data | scikit-learn, XGBoost, category_encoders, pandas, NumPy |

## Run with Docker

```bash
docker build -t real-estate-hub .
```

```bash
docker run --rm -p 8000:8000 real-estate-hub
```

Open http://localhost:8000.

## Run for development

You need Python 3.12 and Node.js 22. Clone the repository:

```bash
git clone https://github.com/keerthi-180205/real-estate-integellence-system.git
```

```bash
cd real-estate-integellence-system
```

**API** (first terminal, from the project root):

```bash
python3 -m venv venv
```

```bash
source venv/bin/activate
```

```bash
pip install -r requirements.txt
```

```bash
uvicorn backend.main:app --reload
```

**Frontend** (second terminal):

```bash
cd frontend
```

```bash
npm ci
```

```bash
npm run dev
```

Open http://localhost:5173. Requests to `/api` are forwarded to the API on port 8000, whose interactive documentation is at http://localhost:8000/docs.

## Project structure

```text
backend/main.py          API: prediction, analytics and recommendations
backend/model.py         Prediction logic shared with training
scripts/train_model.py   Trains and evaluates the models
models/                  Trained models and their metrics
frontend/src/            React app
data/                    Datasets and precomputed files
notebook/                Data cleaning, analysis and early model experiments
df.pkl                   Model input columns and their allowed values
```

The notebooks need extra packages:

```bash
pip install -r requirements-notebooks.txt
```

The model is a pickle file, so the library versions in `requirements.txt` are pinned. Retrain it whenever you change them.
