from __future__ import annotations

from datetime import datetime

import httpx

from .base import OHLCVProvider, ProviderCandle, ProviderError

_INTRADAY = {"1m": "1min", "5m": "5min", "15m": "15min", "1h": "60min"}


class AlphaVantageProvider(OHLCVProvider):
    name = "alphavantage"

    async def fetch_ohlcv(self, symbol, timeframe, start=None, end=None, limit=5000):
        params = {"symbol": symbol.upper(), "apikey": self.api_key, "outputsize": "full", "datatype": "json"}
        if timeframe in _INTRADAY:
            params["function"] = "TIME_SERIES_INTRADAY"
            params["interval"] = _INTRADAY[timeframe]
            key = f"Time Series ({_INTRADAY[timeframe]})"
        elif timeframe == "1D":
            params["function"] = "TIME_SERIES_DAILY"
            key = "Time Series (Daily)"
        elif timeframe == "1W":
            params["function"] = "TIME_SERIES_WEEKLY"
            key = "Weekly Time Series"
        else:
            raise ProviderError(f"Unsupported timeframe: {timeframe}")

        async with httpx.AsyncClient(timeout=30) as client:
            r = await client.get("https://www.alphavantage.co/query", params=params)
        if r.status_code != 200:
            raise ProviderError(f"AlphaVantage error {r.status_code}")
        data = r.json()
        if key not in data:
            raise ProviderError(data.get("Note") or data.get("Error Message") or "Unexpected AlphaVantage response")

        candles = []
        for ts_str, bar in data[key].items():
            ts = datetime.fromisoformat(ts_str)
            if (start and ts < start.replace(tzinfo=None)) or (end and ts > end.replace(tzinfo=None)):
                continue
            candles.append(
                ProviderCandle(
                    ts=ts,
                    open=float(bar["1. open"]), high=float(bar["2. high"]),
                    low=float(bar["3. low"]), close=float(bar["4. close"]),
                    volume=float(bar.get("5. volume", 0)),
                )
            )
        candles.sort(key=lambda c: c.ts)
        return candles[-limit:]
