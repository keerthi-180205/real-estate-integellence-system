# 1. Build the React frontend
FROM node:22-slim AS frontend
WORKDIR /frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/ ./
RUN npm run build

# 2. Serve it, together with the API, from Python
FROM python:3.12-slim
WORKDIR /app

# XGBoost needs the OpenMP runtime
RUN apt-get update && apt-get install -y --no-install-recommends libgomp1 \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY backend/ backend/
COPY data/ data/
COPY df.pkl .
COPY models/ models/
COPY --from=frontend /frontend/dist frontend/dist

RUN useradd --create-home appuser
USER appuser

EXPOSE 8000

# Hosting platforms usually set PORT; 8000 is used otherwise.
CMD ["sh", "-c", "exec uvicorn backend.main:app --host 0.0.0.0 --port ${PORT:-8000}"]
