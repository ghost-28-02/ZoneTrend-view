from datetime import datetime

from pydantic import BaseModel, ConfigDict


class ZoneOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    zone_id: str
    type: str
    structure: str
    top: float
    bottom: float
    midpoint: float | None = None
    proximal: float | None = None
    distal: float | None = None
    width: float | None = None
    width_atr: float | None = None
    formation_date: datetime
    formation_idx: int | None = None
    base_start_date: datetime | None = None
    base_end_date: datetime | None = None
    base_length: int | None = None
    base_wick_frac: float | None = None
    avg_atr: float | None = None
    departure_body_atr: float | None = None
    departure_close_ratio: float | None = None
    leg_out_clear_atr: float | None = None
    leg_out_disp_atr: float | None = None
    leg_out_candles: int | None = None
    leg_out_velocity: float | None = None
    leg_out_vol_exp: float | None = None
    leg_in_disp_atr: float | None = None
    leg_in_candles: int | None = None
    leg_in_velocity: float | None = None
    disp_base_ratio: float | None = None
    arrival_cleanliness: float | None = None
    departure_volume_ratio: float | None = None
    base_volume_ratio: float | None = None
    trend_score: float | None = None
    trend_aligned: bool | None = None
    strength: float | None = None
    quality_score: float | None = None
    weekly_trend_align: float | None = None
    weekly_in_zone: bool | None = None
    weekly_dist_atr: float | None = None
    weekly_zone_strength: float | None = None
    weekly_zone_fresh: bool | None = None
    weekly_confluence_score: float | None = None
    weekly_confirmed: bool | None = None
    freshness_score: float | None = None
    strength_pit: float | None = None
    adjusted_strength_posthoc: float | None = None
    merged_count: int | None = None
    test_count: int | None = None
    status: str
    last_test_date: datetime | None = None
    invalidation_date: datetime | None = None


class ZoneStats(BaseModel):
    total_zones: int
    active_zones: int
    tested_zones: int
    broken_zones: int
    supply_zones: int
    demand_zones: int
    avg_strength: float | None
    avg_quality: float | None
    fresh_zones: int
    weekly_confirmed_zones: int
    by_structure: dict[str, int]
