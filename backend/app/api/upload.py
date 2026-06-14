from __future__ import annotations

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile
from pydantic import BaseModel
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from ..config import get_settings
from ..database import get_db
from ..models import Candle, SymbolMeta, Zone
from ..services.csv_parser import parse_ohlcv_csv, parse_zones_csv

router = APIRouter(prefix="/api/upload", tags=["upload"])


class UploadResult(BaseModel):
    ok: bool
    rows_imported: int
    warnings: list[str] = []
    errors: list[str] = []


async def _read_upload(file: UploadFile) -> bytes:
    settings = get_settings()
    content = await file.read()
    if len(content) > settings.max_upload_mb * 1024 * 1024:
        raise HTTPException(status_code=413, detail=f"File exceeds {settings.max_upload_mb} MB limit")
    return content


@router.post("/ohlcv", response_model=UploadResult)
async def upload_ohlcv(
    symbol: str = Query(...),
    timeframe: str = Query("1D"),
    replace: bool = Query(True),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
):
    content = await _read_upload(file)
    result = parse_ohlcv_csv(content)
    if not result.ok:
        return UploadResult(ok=False, rows_imported=0, errors=result.errors, warnings=result.warnings)

    if replace:
        db.execute(delete(Candle).where(Candle.symbol == symbol, Candle.timeframe == timeframe))

    db.add_all(
        Candle(symbol=symbol, timeframe=timeframe, **row) for row in result.rows
    )
    meta = db.scalar(select(SymbolMeta).where(SymbolMeta.symbol == symbol, SymbolMeta.timeframe == timeframe))
    if meta is None:
        meta = SymbolMeta(symbol=symbol, timeframe=timeframe)
        db.add(meta)
    meta.source = "csv"
    meta.candle_count = len(result.rows)
    if result.rows:
        meta.first_ts = result.rows[0]["ts"]
        meta.last_ts = result.rows[-1]["ts"]
    db.commit()
    return UploadResult(ok=True, rows_imported=len(result.rows), warnings=result.warnings)


@router.post("/zones", response_model=UploadResult)
async def upload_zones(
    symbol: str = Query(...),
    timeframe: str = Query("1D"),
    replace: bool = Query(True),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
):
    content = await _read_upload(file)
    result = parse_zones_csv(content)
    if not result.ok:
        return UploadResult(ok=False, rows_imported=0, errors=result.errors, warnings=result.warnings)

    if replace:
        db.execute(delete(Zone).where(Zone.symbol == symbol, Zone.timeframe == timeframe))

    db.add_all(Zone(symbol=symbol, timeframe=timeframe, **row) for row in result.rows)
    db.commit()
    return UploadResult(ok=True, rows_imported=len(result.rows), warnings=result.warnings)
