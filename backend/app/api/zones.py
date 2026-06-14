from __future__ import annotations

from fastapi import APIRouter, Depends, Query
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import Zone
from ..schemas import ZoneOut, ZoneStats

router = APIRouter(prefix="/api/zones", tags=["zones"])


def _base_query(symbol: str, timeframe: str):
    return select(Zone).where(Zone.symbol == symbol, Zone.timeframe == timeframe)


@router.get("/{symbol}", response_model=list[ZoneOut])
def get_zones(
    symbol: str,
    timeframe: str = Query("1D"),
    type: str | None = None,
    structure: str | None = None,
    status: str | None = None,
    min_strength: float | None = None,
    min_quality: float | None = None,
    weekly_confirmed: bool | None = None,
    fresh_only: bool = False,
    db: Session = Depends(get_db),
):
    q = _base_query(symbol, timeframe)
    if type:
        q = q.where(Zone.type == type.upper())
    if structure:
        q = q.where(Zone.structure.in_([s.strip().upper() for s in structure.split(",")]))
    if status:
        q = q.where(Zone.status.in_([s.strip().upper() for s in status.split(",")]))
    if min_strength is not None:
        q = q.where(Zone.strength >= min_strength)
    if min_quality is not None:
        q = q.where(Zone.quality_score >= min_quality)
    if weekly_confirmed:
        q = q.where(Zone.weekly_confirmed.is_(True))
    if fresh_only:
        q = q.where(Zone.test_count == 0)
    return db.scalars(q.order_by(Zone.formation_date)).all()


@router.get("/{symbol}/stats", response_model=ZoneStats)
def zone_stats(symbol: str, timeframe: str = Query("1D"), db: Session = Depends(get_db)):
    zones = db.scalars(_base_query(symbol, timeframe)).all()
    n = len(zones)

    def count(pred):
        return sum(1 for z in zones if pred(z))

    strengths = [z.strength for z in zones if z.strength is not None]
    qualities = [z.quality_score for z in zones if z.quality_score is not None]
    by_structure: dict[str, int] = {}
    for z in zones:
        by_structure[z.structure] = by_structure.get(z.structure, 0) + 1

    return ZoneStats(
        total_zones=n,
        active_zones=count(lambda z: z.status == "ACTIVE"),
        tested_zones=count(lambda z: z.status == "TESTED"),
        broken_zones=count(lambda z: z.status == "BROKEN"),
        supply_zones=count(lambda z: z.type == "SUPPLY"),
        demand_zones=count(lambda z: z.type == "DEMAND"),
        avg_strength=round(sum(strengths) / len(strengths), 4) if strengths else None,
        avg_quality=round(sum(qualities) / len(qualities), 4) if qualities else None,
        fresh_zones=count(lambda z: (z.test_count or 0) == 0),
        weekly_confirmed_zones=count(lambda z: bool(z.weekly_confirmed)),
        by_structure=by_structure,
    )
