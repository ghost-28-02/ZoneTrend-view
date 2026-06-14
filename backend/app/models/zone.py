from datetime import datetime

from sqlalchemy import Boolean, DateTime, Float, Index, Integer, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from ..database import Base


class Zone(Base):
    """Pre-computed Supply/Demand zone. One row per zone per symbol/timeframe."""

    __tablename__ = "zones"
    __table_args__ = (
        UniqueConstraint("symbol", "timeframe", "zone_id", name="uq_zone"),
        Index("ix_zones_lookup", "symbol", "timeframe", "status", "type"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    symbol: Mapped[str] = mapped_column(String(32), index=True)
    timeframe: Mapped[str] = mapped_column(String(8), default="1D")

    zone_id: Mapped[str] = mapped_column(String(64))
    type: Mapped[str] = mapped_column(String(16))  # SUPPLY | DEMAND
    structure: Mapped[str] = mapped_column(String(16))  # DBR | DBD | RBR | RBD

    top: Mapped[float] = mapped_column(Float)
    bottom: Mapped[float] = mapped_column(Float)
    midpoint: Mapped[float | None] = mapped_column(Float, nullable=True)
    proximal: Mapped[float | None] = mapped_column(Float, nullable=True)
    distal: Mapped[float | None] = mapped_column(Float, nullable=True)
    width: Mapped[float | None] = mapped_column(Float, nullable=True)
    width_atr: Mapped[float | None] = mapped_column(Float, nullable=True)

    formation_date: Mapped[datetime] = mapped_column(DateTime)
    formation_idx: Mapped[int | None] = mapped_column(Integer, nullable=True)
    base_start_date: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    base_end_date: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    base_length: Mapped[int | None] = mapped_column(Integer, nullable=True)
    base_wick_frac: Mapped[float | None] = mapped_column(Float, nullable=True)

    avg_atr: Mapped[float | None] = mapped_column(Float, nullable=True)
    departure_body_atr: Mapped[float | None] = mapped_column(Float, nullable=True)
    departure_close_ratio: Mapped[float | None] = mapped_column(Float, nullable=True)
    leg_out_clear_atr: Mapped[float | None] = mapped_column(Float, nullable=True)
    leg_out_disp_atr: Mapped[float | None] = mapped_column(Float, nullable=True)
    leg_out_candles: Mapped[int | None] = mapped_column(Integer, nullable=True)
    leg_out_velocity: Mapped[float | None] = mapped_column(Float, nullable=True)
    leg_out_vol_exp: Mapped[float | None] = mapped_column(Float, nullable=True)
    leg_in_disp_atr: Mapped[float | None] = mapped_column(Float, nullable=True)
    leg_in_candles: Mapped[int | None] = mapped_column(Integer, nullable=True)
    leg_in_velocity: Mapped[float | None] = mapped_column(Float, nullable=True)
    disp_base_ratio: Mapped[float | None] = mapped_column(Float, nullable=True)
    arrival_cleanliness: Mapped[float | None] = mapped_column(Float, nullable=True)
    departure_volume_ratio: Mapped[float | None] = mapped_column(Float, nullable=True)
    base_volume_ratio: Mapped[float | None] = mapped_column(Float, nullable=True)

    trend_score: Mapped[float | None] = mapped_column(Float, nullable=True)
    trend_aligned: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    strength: Mapped[float | None] = mapped_column(Float, nullable=True)
    quality_score: Mapped[float | None] = mapped_column(Float, nullable=True)

    weekly_trend_align: Mapped[float | None] = mapped_column(Float, nullable=True)
    weekly_in_zone: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    weekly_dist_atr: Mapped[float | None] = mapped_column(Float, nullable=True)
    weekly_zone_strength: Mapped[float | None] = mapped_column(Float, nullable=True)
    weekly_zone_fresh: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    weekly_confluence_score: Mapped[float | None] = mapped_column(Float, nullable=True)
    weekly_confirmed: Mapped[bool | None] = mapped_column(Boolean, nullable=True)

    freshness_score: Mapped[float | None] = mapped_column(Float, nullable=True)
    strength_pit: Mapped[float | None] = mapped_column(Float, nullable=True)
    adjusted_strength_posthoc: Mapped[float | None] = mapped_column(Float, nullable=True)

    merged_count: Mapped[int | None] = mapped_column(Integer, nullable=True)
    test_count: Mapped[int | None] = mapped_column(Integer, nullable=True)
    status: Mapped[str] = mapped_column(String(16), default="ACTIVE")  # ACTIVE | TESTED | BROKEN
    last_test_date: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    invalidation_date: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
