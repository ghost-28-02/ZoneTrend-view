from __future__ import annotations

from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import Candle, SymbolMeta
from ..providers import ProviderError, get_provider
from ..schemas import CandleOut, CandlePage, SymbolInfo

router = APIRouter(prefix="/api/ohlcv", tags=["ohlcv"])


@router.get("/symbols", response_model=list[SymbolInfo])
def list_symbols(db: Session = Depends(get_db)):
    return db.scalars(select(SymbolMeta).order_by(SymbolMeta.symbol)).all()


@router.get("/{symbol}", response_model=CandlePage)
def get_candles(
    symbol: str,
    timeframe: str = Query("1D"),
    start: datetime | None = None,
    end: datetime | None = None,
    limit: int = Query(100_000, le=600_000),
    offset: int = 0,
    db: Session = Depends(get_db),
):
    """Paginated candle history, ascending by time."""
    q = select(Candle).where(Candle.symbol == symbol, Candle.timeframe == timeframe)
    cq = select(func.count()).select_from(Candle).where(Candle.symbol == symbol, Candle.timeframe == timeframe)
    if start:
        q = q.where(Candle.ts >= start)
        cq = cq.where(Candle.ts >= start)
    if end:
        q = q.where(Candle.ts <= end)
        cq = cq.where(Candle.ts <= end)
    total = db.scalar(cq) or 0
    candles = db.scalars(q.order_by(Candle.ts).offset(offset).limit(limit)).all()
    return CandlePage(
        symbol=symbol,
        timeframe=timeframe,
        candles=[CandleOut.model_validate(c) for c in candles],
        total=total,
        has_more=offset + len(candles) < total,
    )


@router.post("/{symbol}/sync", response_model=SymbolInfo)
async def sync_from_provider(
    symbol: str,
    timeframe: str = Query("1D"),
    start: datetime | None = None,
    end: datetime | None = None,
    provider: str | None = None,
    db: Session = Depends(get_db),
):
    """Fetch candles from the configured provider and persist them (API mode)."""
    try:
        prov = get_provider(provider)
        fetched = await prov.fetch_ohlcv(symbol, timeframe, start=start, end=end, limit=500_000)
    except ProviderError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc

    if not fetched:
        raise HTTPException(status_code=404, detail="Provider returned no candles")

    existing = set(
        db.scalars(
            select(Candle.ts).where(Candle.symbol == symbol, Candle.timeframe == timeframe)
        ).all()
    )
    new_rows = [
        Candle(symbol=symbol, timeframe=timeframe, ts=c.ts, open=c.open, high=c.high,
               low=c.low, close=c.close, volume=c.volume)
        for c in fetched
        if c.ts not in existing
    ]
    db.add_all(new_rows)
    meta = db.scalar(select(SymbolMeta).where(SymbolMeta.symbol == symbol, SymbolMeta.timeframe == timeframe))
    if meta is None:
        meta = SymbolMeta(symbol=symbol, timeframe=timeframe)
        db.add(meta)
    meta.source = prov.name
    meta.candle_count = len(existing) + len(new_rows)
    all_ts = existing | {c.ts for c in fetched}
    meta.first_ts, meta.last_ts = min(all_ts), max(all_ts)
    db.commit()
    db.refresh(meta)
    return meta


@router.get("/{symbol}/latest", response_model=list[CandleOut])
async def latest_from_provider(symbol: str, timeframe: str = Query("1D"), count: int = 2, provider: str | None = None):
    """Live tail for auto-refresh (does not persist)."""
    try:
        prov = get_provider(provider)
        candles = await prov.fetch_latest(symbol, timeframe, count=count)
    except ProviderError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc
    return [CandleOut(ts=c.ts, open=c.open, high=c.high, low=c.low, close=c.close, volume=c.volume) for c in candles]
