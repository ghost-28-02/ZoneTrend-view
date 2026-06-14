# Deployment Guide

## 1. Docker Compose on a VM (simplest)

```bash
git clone <repo> && cd zone-view
PROVIDER=polygon PROVIDER_API_KEY=xxx docker compose up -d --build
```

Put a reverse proxy in front (Caddy/nginx/Traefik) for TLS:

```nginx
server {
    listen 443 ssl;
    server_name app.example.com;

    location /api/ {
        proxy_pass http://127.0.0.1:8000;
        client_max_body_size 256m;        # CSV uploads
    }
    location / {
        proxy_pass http://127.0.0.1:3000;
    }
}
```

When frontend and backend share one domain behind the proxy, rebuild the frontend with
`NEXT_PUBLIC_API_URL=https://app.example.com` (build arg in `docker-compose.yml`).

## 2. Split deployment

- **Frontend → Vercel**: import `frontend/`, set `NEXT_PUBLIC_API_URL` env var. (Remove `output: "standalone"` from `next.config.mjs` if you prefer Vercel's default output.)
- **Backend → Fly.io / Railway / Render**: deploy `backend/Dockerfile`; set `CORS_ORIGINS` to your frontend URL; mount a volume for SQLite or point `DATABASE_URL` at managed PostgreSQL.

## 3. Production database (PostgreSQL)

```ini
DATABASE_URL=postgresql+psycopg://zoneview:****@db-host:5432/zoneview
```

Add `psycopg[binary]` to `backend/requirements.txt`. Tables auto-create on startup; adopt Alembic when you need versioned migrations. The schema is portable — no SQLite-specific SQL is used (the only variant is the integer PK type, handled automatically).

## 4. Hardening checklist

- Set `CORS_ORIGINS` to exact production origins (no `*`).
- Keep `PROVIDER_API_KEY` in a secret manager, never in the image.
- Cap `MAX_UPLOAD_MB` to a sensible value.
- Run uvicorn with multiple workers: `uvicorn app.main:app --workers 4` (PostgreSQL recommended once >1 worker).
- Add rate limiting at the proxy for `/api/upload/*` and `/api/ohlcv/*/sync`.
- Monitor `/api/health` for liveness.

## 5. Performance notes

- 500k candles stream through one paginated request loop (100k/page, gzip-compressed).
- Zones render via a single canvas primitive — avoid per-zone series if you extend the chart.
- The zone table is virtualized; keep row height fixed (32px) if you restyle it.
