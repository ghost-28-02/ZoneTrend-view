from __future__ import annotations

from datetime import datetime, timedelta, timezone

import httpx

from .base import OHLCVProvider, ProviderCandle, ProviderError

_TF = {"1m": "1m", "5m": "5m", "15m": "15m", "1h": "60m", "1D": "1d", "1W": "1wk"}


class YahooProvider(OHLCVProvider):
    """Yahoo Finance public chart API (no key required)."""

    name = "yahoo"

    async def fetch_ohlcv(self, symbol, timeframe, start=None, end=None, limit=5000):
        if timeframe not in _TF:
            raise ProviderError(f"Unsupported timeframe: {timeframe} (4h not offered by Yahoo)")
        end = end or datetime.now(timezone.utc)
        if start is None:
            days = 7 if timeframe == "1m" else 59 if timeframe in ("5m", "15m") else 720 if timeframe == "1h" else 3650
            start = end - timedelta(days=days)

        params = {
            "interval": _TF[timeframe],
            "period1": int(start.timestamp()),
            "period2": int(end.timestamp()),
            "events": "history",
        }
        url = f"https://query1.finance.yahoo.com/v8/finance/chart/{symbol.upper()}"
        async with httpx.AsyncClient(timeout=30, headers={"User-Agent": "Mozilla/5.0"}) as client:
            r = await client.get(url, params=params)
        if r.status_code != 200:
            raise ProviderError(f"Yahoo error {r.status_code}: {r.text[:200]}")
        result = (r.json().get("chart", {}).get("result") or [None])[0]
        if not result:
            raise ProviderError("Yahoo returned no data")

        ts_list = result.get("timestamp", [])
        quote = result["indicators"]["quote"][0]
        candles = []
        for i, t in enumerate(ts_list):
            o, h, l, c = quote["open"][i], quote["high"][i], quote["low"][i], quote["close"][i]
            if None in (o, h, l, c):
                continue
            candles.append(
                ProviderCandle(
                    ts=datetime.fromtimestamp(t, tz=timezone.utc).replace(tzinfo=None),
                    open=o, high=h, low=l, close=c, volume=float(quote["volume"][i] or 0),
                )
            )
        return candles[-limit:]
