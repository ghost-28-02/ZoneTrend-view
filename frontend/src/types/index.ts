/** Core domain types shared across the app. */

export type ZoneType = "SUPPLY" | "DEMAND";
export type ZoneStructure = "DBR" | "DBD" | "RBR" | "RBD";
export type ZoneStatus = "ACTIVE" | "TESTED" | "BROKEN";
export type Timeframe = "1m" | "5m" | "15m" | "1h" | "4h" | "1D" | "1W";

export const TIMEFRAMES: Timeframe[] = ["1m", "5m", "15m", "1h", "4h", "1D", "1W"];

/** Seconds per timeframe bucket (1W handled calendar-aware in resample). */
export const TIMEFRAME_SECONDS: Record<Timeframe, number> = {
  "1m": 60,
  "5m": 300,
  "15m": 900,
  "1h": 3600,
  "4h": 14400,
  "1D": 86400,
  "1W": 604800,
};

/** OHLCV candle. `time` is unix seconds (UTC). */
export interface Candle {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

/** A pre-computed supply/demand zone (all 50 CSV fields). Dates are unix seconds or null. */
export interface Zone {
  zone_id: string;
  type: ZoneType;
  structure: ZoneStructure;
  top: number;
  bottom: number;
  midpoint: number | null;
  proximal: number | null;
  distal: number | null;
  width: number | null;
  width_atr: number | null;
  formation_date: number;
  formation_idx: number | null;
  base_start_date: number | null;
  base_end_date: number | null;
  base_length: number | null;
  base_wick_frac: number | null;
  avg_atr: number | null;
  departure_body_atr: number | null;
  departure_close_ratio: number | null;
  leg_out_clear_atr: number | null;
  leg_out_disp_atr: number | null;
  leg_out_candles: number | null;
  leg_out_velocity: number | null;
  leg_out_vol_exp: number | null;
  leg_in_disp_atr: number | null;
  leg_in_candles: number | null;
  leg_in_velocity: number | null;
  disp_base_ratio: number | null;
  arrival_cleanliness: number | null;
  departure_volume_ratio: number | null;
  base_volume_ratio: number | null;
  trend_score: number | null;
  trend_aligned: boolean | null;
  strength: number | null;
  quality_score: number | null;
  weekly_trend_align: number | null;
  weekly_in_zone: boolean | null;
  weekly_dist_atr: number | null;
  weekly_zone_strength: number | null;
  weekly_zone_fresh: boolean | null;
  weekly_confluence_score: number | null;
  weekly_confirmed: boolean | null;
  freshness_score: number | null;
  strength_pit: number | null;
  adjusted_strength_posthoc: number | null;
  merged_count: number | null;
  test_count: number | null;
  status: ZoneStatus;
  last_test_date: number | null;
  invalidation_date: number | null;
}

export interface ZoneFilters {
  types: ZoneType[];
  structures: ZoneStructure[];
  statuses: ZoneStatus[];
  minStrength: number;
  minQuality: number;
  weeklyConfirmedOnly: boolean;
  freshOnly: boolean;
  search: string;
}

export const DEFAULT_FILTERS: ZoneFilters = {
  types: ["SUPPLY", "DEMAND"],
  structures: ["DBR", "DBD", "RBR", "RBD"],
  statuses: ["ACTIVE", "TESTED", "BROKEN"],
  minStrength: 0,
  minQuality: 0,
  weeklyConfirmedOnly: false,
  freshOnly: false,
  search: "",
};

export interface ZoneStats {
  total: number;
  active: number;
  tested: number;
  broken: number;
  supply: number;
  demand: number;
  avgStrength: number | null;
  avgQuality: number | null;
  fresh: number;
  weeklyConfirmed: number;
  byStructure: Record<string, number>;
}

export type DataMode = "csv" | "api";
