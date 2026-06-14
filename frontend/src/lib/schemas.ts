/** Zod validation schemas for CSV rows and API payloads. */
import { z } from "zod";

const num = z.coerce.number().refine((v) => Number.isFinite(v), "must be a finite number");

const optionalNum = z
  .union([z.string(), z.number(), z.null(), z.undefined()])
  .transform((v) => {
    if (v === null || v === undefined || String(v).trim() === "") return null;
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  });

const optionalInt = optionalNum.transform((v) => (v === null ? null : Math.round(v)));

const optionalBool = z
  .union([z.string(), z.number(), z.boolean(), z.null(), z.undefined()])
  .transform((v) => {
    if (v === null || v === undefined || String(v).trim() === "") return null;
    if (typeof v === "boolean") return v;
    const s = String(v).trim().toLowerCase();
    if (["true", "1", "yes", "y", "t", "1.0"].includes(s)) return true;
    if (["false", "0", "no", "n", "f", "0.0"].includes(s)) return false;
    const n = Number(s);
    return Number.isFinite(n) ? n !== 0 : null;
  });

/** Parses a date string into unix seconds (UTC). */
export function parseDateToUnix(value: string | null | undefined): number | null {
  if (value === null || value === undefined) return null;
  const s = String(value).trim();
  if (!s) return null;
  // Plain date → treat as UTC midnight
  const isoDay = /^\d{4}-\d{2}-\d{2}$/;
  const ms = isoDay.test(s) ? Date.parse(`${s}T00:00:00Z`) : Date.parse(s);
  return Number.isNaN(ms) ? null : Math.floor(ms / 1000);
}

const requiredDate = z
  .union([z.string(), z.number()])
  .transform((v, ctx) => {
    const unix = typeof v === "number" ? (v > 1e12 ? Math.floor(v / 1000) : v) : parseDateToUnix(v);
    if (unix === null) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: `invalid date '${v}'` });
      return z.NEVER;
    }
    return unix;
  });

const optionalDate = z
  .union([z.string(), z.number(), z.null(), z.undefined()])
  .transform((v) => {
    if (v === null || v === undefined || String(v).trim() === "") return null;
    if (typeof v === "number") return v > 1e12 ? Math.floor(v / 1000) : v;
    return parseDateToUnix(v);
  });

export const ohlcvRowSchema = z.object({
  date: requiredDate,
  open: num,
  high: num,
  low: num,
  close: num,
  volume: z.union([num, z.literal("")]).transform((v) => (v === "" ? 0 : v)),
});

export type OhlcvRow = z.infer<typeof ohlcvRowSchema>;

export const zoneRowSchema = z
  .object({
    zone_id: z.coerce.string().min(1, "zone_id is required"),
    type: z
      .string()
      .transform((s) => s.trim().toUpperCase())
      .pipe(z.enum(["SUPPLY", "DEMAND"])),
    structure: z
      .string()
      .transform((s) => s.trim().toUpperCase())
      .pipe(z.enum(["DBR", "DBD", "RBR", "RBD"])),
    top: num,
    bottom: num,
    midpoint: optionalNum,
    proximal: optionalNum,
    distal: optionalNum,
    width: optionalNum,
    width_atr: optionalNum,
    formation_date: requiredDate,
    formation_idx: optionalInt,
    base_start_date: optionalDate,
    base_end_date: optionalDate,
    base_length: optionalInt,
    base_wick_frac: optionalNum,
    avg_atr: optionalNum,
    departure_body_atr: optionalNum,
    departure_close_ratio: optionalNum,
    leg_out_clear_atr: optionalNum,
    leg_out_disp_atr: optionalNum,
    leg_out_candles: optionalInt,
    leg_out_velocity: optionalNum,
    leg_out_vol_exp: optionalNum,
    leg_in_disp_atr: optionalNum,
    leg_in_candles: optionalInt,
    leg_in_velocity: optionalNum,
    disp_base_ratio: optionalNum,
    arrival_cleanliness: optionalNum,
    departure_volume_ratio: optionalNum,
    base_volume_ratio: optionalNum,
    trend_score: optionalNum,
    trend_aligned: optionalBool,
    strength: optionalNum,
    quality_score: optionalNum,
    weekly_trend_align: optionalNum,
    weekly_in_zone: optionalBool,
    weekly_dist_atr: optionalNum,
    weekly_zone_strength: optionalNum,
    weekly_zone_fresh: optionalBool,
    weekly_confluence_score: optionalNum,
    weekly_confirmed: optionalBool,
    freshness_score: optionalNum,
    strength_pit: optionalNum,
    adjusted_strength_posthoc: optionalNum,
    merged_count: optionalInt,
    test_count: optionalInt,
    status: z
      .string()
      .transform((s) => s.trim().toUpperCase())
      .pipe(z.enum(["ACTIVE", "TESTED", "BROKEN"])),
    last_test_date: optionalDate,
    invalidation_date: optionalDate,
  })
  .transform((row) => {
    // normalize top/bottom orientation
    if (row.top < row.bottom) {
      const t = row.top;
      row.top = row.bottom;
      row.bottom = t;
    }
    return row;
  });

export type ZoneRow = z.infer<typeof zoneRowSchema>;

export const OHLCV_REQUIRED_COLUMNS = ["date", "open", "high", "low", "close", "volume"] as const;

export const ZONE_REQUIRED_COLUMNS = [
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
] as const;
