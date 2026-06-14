from __future__ import annotations

from datetime import datetime

import httpx

from .base import OHLCVProvider, ProviderCandle, ProviderError

_TF = {"1m": "1min", "5m": "5min", "15m": "15min", "1h": "1h", "4h": "4h", "1D": "1day", "1W": "1week"}


class TwelveDataProvider(OHLCVProvider):
    name = "twelvedata"

    async def fetch_ohlcv(self, symbol, timeframe, start=None, end=None, limit=5000):
        if timeframe not in _TF:
            raise ProviderError(f"Unsupported timeframe: {timeframe}")
        params = {
            "symbol": symbol.upper(),
            "interval": _TF[timeframe],
            "outputsize": min(limit, 5000),
            "apikey": self.api_key,
            "order": "ASC",
        }
        if start:
            params["start_date"] = start.strftime("%Y-%m-%d %H:%M:%S")
        if end:
            params["end_date"] = end.strftime("%Y-%m-%d %H:%M:%S")

        async with httpx.AsyncClient(timeout=30) as client:
            r = await client.get("https://api.twelvedata.com/time_series", params=params)
        data = r.json()
        if data.get("status") == "error":
            raise ProviderError(data.get("message", "TwelveData error"))

        candles = []
        for bar in data.get("values", []):
            candles.append(
                ProviderCandle(
                    ts=datetime.fromisoformat(bar["datetime"]),
                    open=float(bar["open"]), high=float(bar["high"]),
                    low=float(bar["low"]), close=float(bar["close"]),
                    volume=float(bar.get("volume") or 0),
                )
            )
        candles.sort(key=lambda c: c.ts)
        return candles
