from datetime import datetime

from pydantic import BaseModel, ConfigDict


class CandleOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    ts: datetime
    open: float
    high: float
    low: float
    close: float
    volume: float


class CandlePage(BaseModel):
    symbol: str
    timeframe: str
    candles: list[CandleOut]
    total: int
    has_more: bool


class SymbolInfo(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    symbol: str
    timeframe: str
    source: str
    candle_count: int
    first_ts: datetime | None
    last_ts: datetime | None
