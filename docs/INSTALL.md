# Installation Guide

## Prerequisites

| Tool | Version | Needed for |
|---|---|---|
| Node.js | ≥ 18.18 (20 LTS recommended) | frontend |
| Python | ≥ 3.10 (3.12 recommended) | backend |
| Docker + Compose | latest | containerized setup (optional) |

The frontend alone is enough for **CSV mode** — install the backend only if you want API mode, persistence, or server-side uploads.

## Option A — Docker (everything)

```bash
docker compose up --build
```

Frontend: http://localhost:3000 · Backend docs: http://localhost:8000/docs

To enable a live data provider:

```bash
PROVIDER=polygon PROVIDER_API_KEY=xxxx docker compose up --build
```

## Option B — Manual

### 1. Backend

```bash
cd backend
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env             # edit as needed
uvicorn app.main:app --reload --port 8000
```

Verify: `curl http://localhost:8000/api/health` → `{"status":"ok"}`

### 2. Frontend

```bash
cd frontend
npm install
cp .env.example .env.local       # NEXT_PUBLIC_API_URL=http://localhost:8000
npm run dev
```

Open http://localhost:3000.

### CSV-only (no backend)

```bash
cd frontend
npm install
NEXT_PUBLIC_API_URL= npm run dev
```

Upload OHLCV + Zones CSVs via **Load data**.

## Loading data

1. Click **Load data** (opens automatically when no data is loaded).
2. Set a symbol label and the timeframe your data is in.
3. Drag in the OHLCV CSV, then the Zones CSV. Validation errors appear inline with line numbers.
4. In API mode, enter a symbol and click **Fetch & load** instead.

## Troubleshooting

- **CORS errors** — add your frontend origin to `CORS_ORIGINS` in `backend/.env`.
- **`Missing required column(s)`** — header names must match exactly (case-insensitive, but all 50 zone columns must exist).
- **Provider 502 errors** — check `PROVIDER_API_KEY`; Yahoo needs no key but rate-limits aggressively.
- **Port conflicts** — change `-p`/`ports` mappings (3000 frontend, 8000 backend).
