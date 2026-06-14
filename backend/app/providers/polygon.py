from __future__ import annotations

from datetime import datetime, timedelta, timezone

import httpx

from .base import OHLCVProvider, ProviderCandle, ProviderError

_TF = {
    "1m": ("1", "minute"), "5m": ("5", "minute"), "15m": ("15", "minute"),
    "1h": ("1", "hour"), "4h": ("4", "hour"), "1D": ("1", "day"), "1W": ("1", "week"),
}


class PolygonProvider(OHLCVProvider):
    name = "polygon"

    async def fetch_ohlcv(self, symbol, timeframe, start=None, end=None, limit=5000):
        if timeframe not in _TF:
            raise ProviderError(f"Unsupported timeframe: {timeframe}")
        mult, span = _TF[timeframe]
        end = end or datetime.now(timezone.utc)
        start = start or end - timedelta(days=365 * 2)
        url = (
            f"https://api.polygon.io/v2/aggs/ticker/{symbol.upper()}/range/"
            f"{mult}/{span}/{start.date()}/{end.date()}"
        )
        candles: list[ProviderCandle] = []
        params = {"adjusted": "true", "sort": "asc", "limit": min(limit, 50000), "apiKey": self.api_key}
        async with httpx.AsyncClient(timeout=30) as client:
            while url:
                r = await client.get(url, params=params)
                if r.status_code != 200:
                    raise ProviderError(f"Polygon error {r.status_code}: {r.text[:200]}")
                data = r.json()
                for bar in data.get("results", []):
                    candles.append(
                        ProviderCandle(
                            ts=datetime.fromtimestamp(bar["t"] / 1000, tz=timezone.utc).replace(tzinfo=None),
                            open=bar["o"], high=bar["h"], low=bar["l"], close=bar["c"],
                            volume=bar.get("v", 0.0),
                        )
                    )
                next_url = data.get("next_url")
                if next_url and len(candles) < limit:
                    url, params = next_url, {"apiKey": self.api_key}
                else:
                    url = None
        return candles[:limit]
