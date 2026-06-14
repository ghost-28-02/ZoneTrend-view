from __future__ import annotations

from datetime import datetime

import httpx

from .base import OHLCVProvider, ProviderCandle, ProviderError


class CustomProvider(OHLCVProvider):
    """Generic REST provider.

    Expects: GET {base_url}/ohlcv?symbol=&timeframe=&start=&end=&limit=
    Response: JSON array of {date|ts, open, high, low, close, volume}
    Auth: Bearer token via PROVIDER_API_KEY if set.
    """

    name = "custom"

    async def fetch_ohlcv(self, symbol, timeframe, start=None, end=None, limit=5000):
        if not self.base_url:
            raise ProviderError("Custom provider requires PROVIDER_BASE_URL")
        params: dict = {"symbol": symbol, "timeframe": timeframe, "limit": limit}
        if start:
            params["start"] = start.isoformat()
        if end:
            params["end"] = end.isoformat()
        headers = {"Authorization": f"Bearer {self.api_key}"} if self.api_key else {}

        async with httpx.AsyncClient(timeout=30, headers=headers) as client:
            r = await client.get(f"{self.base_url.rstrip('/')}/ohlcv", params=params)
        if r.status_code != 200:
            raise ProviderError(f"Custom provider error {r.status_code}: {r.text[:200]}")

        candles = []
        for bar in r.json():
            ts_raw = bar.get("date") or bar.get("ts") or bar.get("time")
            ts = datetime.fromisoformat(str(ts_raw).replace("Z", "+00:00")).replace(tzinfo=None)
            candles.append(
                ProviderCandle(
                    ts=ts,
                    open=float(bar["open"]), high=float(bar["high"]),
                    low=float(bar["low"]), close=float(bar["close"]),
                    volume=float(bar.get("volume", 0)),
                )
            )
        candles.sort(key=lambda c: c.ts)
        return candles
