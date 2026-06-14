"""Pluggable OHLCV provider architecture.

Implement `OHLCVProvider` and register it in `registry.py` to add a source.
All providers normalize to `ProviderCandle` and a unified timeframe notation:
1m 5m 15m 1h 4h 1D 1W
"""
from __future__ import annotations

from abc import ABC, abstractmethod
from dataclasses import dataclass
from datetime import datetime


class ProviderError(Exception):
    pass


@dataclass(frozen=True)
class ProviderCandle:
    ts: datetime
    open: float
    high: float
    low: float
    close: float
    volume: float


class OHLCVProvider(ABC):
    name: str = "base"

    def __init__(self, api_key: str = "", base_url: str = "") -> None:
        self.api_key = api_key
        self.base_url = base_url

    @abstractmethod
    async def fetch_ohlcv(
        self,
        symbol: str,
        timeframe: str,
        start: datetime | None = None,
        end: datetime | None = None,
        limit: int = 5000,
    ) -> list[ProviderCandle]:
        """Fetch candles ascending by time."""

    async def fetch_latest(self, symbol: str, timeframe: str, count: int = 2) -> list[ProviderCandle]:
        """Most recent candles (used by auto-refresh). Default: tail of fetch_ohlcv."""
        candles = await self.fetch_ohlcv(symbol, timeframe, limit=count)
        return candles[-count:]
