# Zone View

A professional trading visualization platform — TradingView-style candlestick charting with pre-computed **Supply/Demand zone** overlays, filtering, analytics, and bar replay.

![stack](https://img.shields.io/badge/Next.js%2014-TypeScript-blue) ![backend](https://img.shields.io/badge/FastAPI-SQLite%2FPostgreSQL-green)

## Features

**Chart** — candlesticks with zoom/pan/crosshair, auto-resize, volume histogram, pluggable indicators (EMA 20/50, SMA 200, ATR 14), OHLCV legend.

**Zones** — rendered as transparent rectangles on a custom canvas primitive (supply = red, demand = green). Opacity scales with `quality_score`, border thickness with `strength`, dashed borders for non-ACTIVE zones. Zones extend from `formation_date` to the current candle or `invalidation_date`. Hover any zone for a full detail tooltip. Handles 10,000+ zones and 500,000+ candles without lag (single-primitive rendering + virtualized table + memoized filtering).

**Sidebar filters** — zone type, structure (DBR/DBD/RBR/RBD), status (active/tested/broken), min strength & quality sliders, weekly-confirmed and fresh-only toggles.

**Zone table** — searchable, sortable, virtualized. Click a row to focus + highlight the zone on the chart.

**Analytics** — stat cards (totals, averages, fresh/broken/weekly-confirmed counts) plus structure, status, and quality-distribution charts.

**Bar replay** — TradingView-style playback: jump to a date, step bar-by-bar, scrub, or play at 0.5×–10×. Zones appear and disappear historically.

**Multi-timeframe** — 1m / 5m / 15m / 1h / 4h / 1D / 1W with client-side resampling in CSV mode and native timeframe requests in API mode.

**Two data modes**
- **CSV mode** — drag-and-drop OHLCV and Zones CSVs; parsed and validated entirely in the browser (no backend needed).
- **API mode** — FastAPI backend with a pluggable provider architecture (Polygon, AlphaVantage, TwelveData, Yahoo Finance, custom REST), SQLite persistence (PostgreSQL-ready), pagination, and 30s auto-refresh of the latest candles.

## Quick start

### Docker (recommended)

```bash
docker compose up --build
# frontend → http://localhost:3000
# backend  → http://localhost:8000/docs
```

### Manual

```bash
# Backend
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload --port 8000

# Frontend (new terminal)
cd frontend
npm install
cp .env.example .env.local
npm run dev          # http://localhost:3000
```

CSV-only usage requires **no backend**: leave `NEXT_PUBLIC_API_URL` empty and just upload files.

## CSV formats

**OHLCV** — required columns: `date,open,high,low,close,volume`. Dates may be `YYYY-MM-DD` or full ISO timestamps.

**Zones** — all 50 columns required (header row must match): `zone_id, type (SUPPLY|DEMAND), structure (DBR|DBD|RBR|RBD), top, bottom, midpoint, proximal, distal, width, width_atr, formation_date, formation_idx, base_start_date, base_end_date, base_length, base_wick_frac, avg_atr, departure_body_atr, departure_close_ratio, leg_out_clear_atr, leg_out_disp_atr, leg_out_candles, leg_out_velocity, leg_out_vol_exp, leg_in_disp_atr, leg_in_candles, leg_in_velocity, disp_base_ratio, arrival_cleanliness, departure_volume_ratio, base_volume_ratio, trend_score, trend_aligned, strength, quality_score, weekly_trend_align, weekly_in_zone, weekly_dist_atr, weekly_zone_strength, weekly_zone_fresh, weekly_confluence_score, weekly_confirmed, freshness_score, strength_pit, adjusted_strength_posthoc, merged_count, test_count, status (ACTIVE|TESTED|BROKEN), last_test_date, invalidation_date`.

Optional numeric/date fields may be blank. Booleans accept `true/false/1/0/yes/no`. Validation errors are reported with line numbers.

## API mode configuration

Set in `backend/.env`:

```ini
PROVIDER=polygon            # polygon | alphavantage | twelvedata | yahoo | custom
PROVIDER_API_KEY=your_key   # not needed for yahoo
PROVIDER_BASE_URL=          # custom provider only
```

Then in the app: **Load data → API mode → enter symbol → Fetch & load**. New providers: implement `OHLCVProvider` in `backend/app/providers/` and register it in `registry.py`.

## Key endpoints

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/ohlcv/{symbol}?timeframe=&limit=&offset=` | Paginated candle history |
| POST | `/api/ohlcv/{symbol}/sync?timeframe=` | Pull history from provider into DB |
| GET | `/api/ohlcv/{symbol}/latest` | Live tail (auto-refresh) |
| GET | `/api/zones/{symbol}` | Zones with server-side filters |
| GET | `/api/zones/{symbol}/stats` | Aggregate statistics |
| POST | `/api/upload/ohlcv` / `/api/upload/zones` | CSV import |

Interactive docs at `/docs`.

## Project structure

```
├── backend/
│   ├── app/
│   │   ├── api/          # REST routes (ohlcv, zones, upload, providers)
│   │   ├── models/       # SQLAlchemy models (Candle, Zone, SymbolMeta)
│   │   ├── schemas/      # Pydantic response models
│   │   ├── services/     # CSV parser + validation
│   │   ├── providers/    # Pluggable OHLCV providers
│   │   ├── config.py / database.py / main.py
│   └── tests/
├── frontend/
│   └── src/
│       ├── app/          # Next.js app router
│       ├── components/
│       │   ├── chart/    # TradingChart, ZonesPrimitive (canvas), tooltip
│       │   ├── sidebar/  # filters
│       │   ├── table/    # virtualized zone table
│       │   ├── analytics/ replay/ upload/ layout/ ui/
│       ├── lib/          # csv, schemas (zod), indicators, resample, zoneFilter, zoneRender, api
│       ├── stores/       # zustand: data, filters, replay, ui
│       └── types/
├── docker-compose.yml
└── docs/                 # INSTALL.md, DEPLOYMENT.md
```

## PostgreSQL migration

1. `pip install "psycopg[binary]"` (add to `requirements.txt`)
2. `DATABASE_URL=postgresql+psycopg://user:pass@host:5432/zoneview`
3. Restart — tables are created automatically (or wire up Alembic for versioned migrations).

## Testing

```bash
cd backend && pytest            # API + CSV validation tests
cd frontend && npm run typecheck
```

See [docs/INSTALL.md](docs/INSTALL.md) and [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for details.
