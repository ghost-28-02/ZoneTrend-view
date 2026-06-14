"""CSV parsing + validation for OHLCV and Zones files.

Validates required columns up-front and reports row-level errors with
line numbers so the frontend can show meaningful messages.
"""
from __future__ import annotations

import io
from dataclasses import dataclass, field
from datetime import datetime

import pandas as pd

OHLCV_REQUIRED = ["date", "open", "high", "low", "close", "volume"]

ZONE_REQUIRED = [
    "zone_id", "type", "structure", "top", "bottom", "midpoint", "proximal", "distal",
    "width", "width_atr", "formation_date", "formation_idx", "base_start_date",
    "base_end_date", "base_length", "base_wick_frac", "avg_atr", "departure_body_atr",
    "departure_close_ratio", "leg_out_clear_atr", "leg_out_disp_atr", "leg_out_candles",
    "leg_out_velocity", "leg_out_vol_exp", "leg_in_disp_atr", "leg_in_candles",
    "leg_in_velocity", "disp_base_ratio", "arrival_cleanliness", "departure_volume_ratio",
    "base_volume_ratio", "trend_score", "trend_aligned", "strength", "quality_score",
    "weekly_trend_align", "weekly_in_zone", "weekly_dist_atr", "weekly_zone_strength",
    "weekly_zone_fresh", "weekly_confluence_score", "weekly_confirmed", "freshness_score",
    "strength_pit", "adjusted_strength_posthoc", "merged_count", "test_count", "status",
    "last_test_date", "invalidation_date",
]

ZONE_INT_COLS = {"formation_idx", "base_length", "leg_out_candles", "leg_in_candles", "merged_count", "test_count"}
ZONE_BOOL_COLS = {"trend_aligned", "weekly_in_zone", "weekly_zone_fresh", "weekly_confirmed"}
ZONE_DATE_COLS = {"formation_date", "base_start_date", "base_end_date", "last_test_date", "invalidation_date"}
ZONE_STR_COLS = {"zone_id", "type", "structure", "status"}


@dataclass
class ParseResult:
    rows: list[dict] = field(default_factory=list)
    errors: list[str] = field(default_factory=list)
    warnings: list[str] = field(default_factory=list)

    @property
    def ok(self) -> bool:
        return not self.errors


def _read_csv(content: bytes) -> pd.DataFrame:
    df = pd.read_csv(io.BytesIO(content), dtype=str, keep_default_na=False, na_values=[""])
    df.columns = [str(c).strip().lower() for c in df.columns]
    return df


def _to_bool(v) -> bool | None:
    if v is None or (isinstance(v, float) and pd.isna(v)):
        return None
    s = str(v).strip().lower()
    if s in ("true", "1", "yes", "y", "t", "1.0"):
        return True
    if s in ("false", "0", "no", "n", "f", "0.0"):
        return False
    try:
        return float(s) != 0.0
    except ValueError:
        return None


def _to_dt(v) -> datetime | None:
    if v is None or (isinstance(v, float) and pd.isna(v)) or str(v).strip() == "":
        return None
    ts = pd.to_datetime(str(v), utc=True, errors="coerce")
    if pd.isna(ts):
        return None
    return ts.tz_convert(None).to_pydatetime()


def parse_ohlcv_csv(content: bytes) -> ParseResult:
    res = ParseResult()
    try:
        df = _read_csv(content)
    except Exception as exc:  # noqa: BLE001
        res.errors.append(f"Could not read CSV file: {exc}")
        return res

    missing = [c for c in OHLCV_REQUIRED if c not in df.columns]
    if missing:
        res.errors.append(
            f"OHLCV CSV is missing required column(s): {', '.join(missing)}. "
            f"Required columns: {', '.join(OHLCV_REQUIRED)}"
        )
        return res

    ts = pd.to_datetime(df["date"], utc=True, errors="coerce")
    bad_dates = ts.isna()
    if bad_dates.any():
        lines = (df.index[bad_dates] + 2).tolist()[:5]
        res.errors.append(f"Invalid date value(s) at line(s) {lines} (and possibly more).")
        return res

    nums = {}
    for col in ("open", "high", "low", "close", "volume"):
        nums[col] = pd.to_numeric(df[col], errors="coerce")
        bad = nums[col].isna()
        if col != "volume" and bad.any():
            lines = (df.index[bad] + 2).tolist()[:5]
            res.errors.append(f"Non-numeric '{col}' value(s) at line(s) {lines}.")
    if res.errors:
        return res
    nums["volume"] = nums["volume"].fillna(0.0)

    sane = nums["high"] >= nums["low"]
    if (~sane).any():
        lines = (df.index[~sane] + 2).tolist()[:5]
        res.warnings.append(f"high < low at line(s) {lines}; rows kept as-is.")

    out = pd.DataFrame(
        {
            "ts": ts.dt.tz_convert(None),
            "open": nums["open"],
            "high": nums["high"],
            "low": nums["low"],
            "close": nums["close"],
            "volume": nums["volume"],
        }
    ).sort_values("ts")

    dupes = out["ts"].duplicated()
    if dupes.any():
        res.warnings.append(f"{int(dupes.sum())} duplicate timestamp(s) dropped (kept first).")
        out = out[~dupes]

    res.rows = out.to_dict("records")
    return res


def parse_zones_csv(content: bytes) -> ParseResult:
    res = ParseResult()
    try:
        df = _read_csv(content)
    except Exception as exc:  # noqa: BLE001
        res.errors.append(f"Could not read CSV file: {exc}")
        return res

    missing = [c for c in ZONE_REQUIRED if c not in df.columns]
    if missing:
        res.errors.append(f"Zones CSV is missing required column(s): {', '.join(missing)}")
        return res

    rows: list[dict] = []
    for i, raw in df.iterrows():
        line = i + 2  # header + 1-indexing
        row: dict = {}
        row_errors: list[str] = []

        for col in ZONE_REQUIRED:
            v = raw.get(col)
            is_blank = v is None or (isinstance(v, float) and pd.isna(v)) or str(v).strip() == ""

            if col in ZONE_STR_COLS:
                if is_blank:
                    row_errors.append(f"line {line}: '{col}' is required")
                else:
                    row[col] = str(v).strip().upper() if col != "zone_id" else str(v).strip()
            elif col in ZONE_DATE_COLS:
                dt = _to_dt(v)
                if dt is None and col == "formation_date":
                    row_errors.append(f"line {line}: invalid formation_date '{v}'")
                row[col] = dt
            elif col in ZONE_BOOL_COLS:
                row[col] = None if is_blank else _to_bool(v)
            elif col in ZONE_INT_COLS:
                if is_blank:
                    row[col] = None
                else:
                    try:
                        row[col] = int(float(str(v)))
                    except ValueError:
                        row_errors.append(f"line {line}: '{col}' must be an integer, got '{v}'")
            else:  # float
                if is_blank:
                    row[col] = None
                else:
                    try:
                        row[col] = float(str(v))
                    except ValueError:
                        row_errors.append(f"line {line}: '{col}' must be numeric, got '{v}'")

        # semantic checks
        if not row_errors:
            if row["type"] not in ("SUPPLY", "DEMAND"):
                row_errors.append(f"line {line}: type must be SUPPLY or DEMAND, got '{row['type']}'")
            if row["status"] not in ("ACTIVE", "TESTED", "BROKEN"):
                row_errors.append(
                    f"line {line}: status must be ACTIVE, TESTED or BROKEN, got '{row['status']}'"
                )
            if row.get("top") is None or row.get("bottom") is None:
                row_errors.append(f"line {line}: top/bottom are required")
            elif row["top"] < row["bottom"]:
                row["top"], row["bottom"] = row["bottom"], row["top"]
                res.warnings.append(f"line {line}: top < bottom — values swapped")

        if row_errors:
            res.errors.extend(row_errors[:3])
            if len(res.errors) > 25:
                res.errors.append("Too many errors — aborting validation.")
                return res
        else:
            rows.append(row)

    res.rows = rows
    return res
