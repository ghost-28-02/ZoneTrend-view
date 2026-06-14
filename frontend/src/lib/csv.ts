/** Client-side CSV parsing (CSV mode) with meaningful, line-numbered errors. */
import Papa from "papaparse";

import type { Candle, Zone } from "@/types";
import {
  OHLCV_REQUIRED_COLUMNS,
  ZONE_REQUIRED_COLUMNS,
  ohlcvRowSchema,
  zoneRowSchema,
} from "./schemas";

export interface CsvParseResult<T> {
  data: T[];
  errors: string[];
  warnings: string[];
}

const MAX_ERRORS = 25;

function parseFile(file: File): Promise<Papa.ParseResult<Record<string, string>>> {
  return new Promise((resolve, reject) => {
    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: "greedy",
      transformHeader: (h) => h.trim().toLowerCase(),
      worker: false,
      complete: resolve,
      error: reject,
    });
  });
}

function checkColumns(actual: string[], required: readonly string[]): string | null {
  const have = new Set(actual);
  const missing = required.filter((c) => !have.has(c));
  return missing.length ? `Missing required column(s): ${missing.join(", ")}` : null;
}

export async function parseOhlcvCsv(file: File): Promise<CsvParseResult<Candle>> {
  const result: CsvParseResult<Candle> = { data: [], errors: [], warnings: [] };
  let parsed: Papa.ParseResult<Record<string, string>>;
  try {
    parsed = await parseFile(file);
  } catch (e) {
    result.errors.push(`Could not read file: ${e instanceof Error ? e.message : String(e)}`);
    return result;
  }

  const columnError = checkColumns(parsed.meta.fields ?? [], OHLCV_REQUIRED_COLUMNS);
  if (columnError) {
    result.errors.push(`OHLCV CSV: ${columnError}. Expected: ${OHLCV_REQUIRED_COLUMNS.join(", ")}`);
    return result;
  }

  const candles: Candle[] = [];
  for (let i = 0; i < parsed.data.length; i++) {
    const r = ohlcvRowSchema.safeParse(parsed.data[i]);
    if (!r.success) {
      if (result.errors.length < MAX_ERRORS) {
        const issue = r.error.issues[0];
        result.errors.push(`Line ${i + 2}: ${issue.path.join(".")} — ${issue.message}`);
      }
      continue;
    }
    const row = r.data;
    candles.push({
      time: row.date,
      open: row.open,
      high: row.high,
      low: row.low,
      close: row.close,
      volume: row.volume,
    });
  }

  if (result.errors.length >= MAX_ERRORS) {
    result.errors.push("Too many invalid rows — fix the file and re-upload.");
    return result;
  }

  candles.sort((a, b) => a.time - b.time);
  const deduped: Candle[] = [];
  let dupes = 0;
  for (const c of candles) {
    if (deduped.length && deduped[deduped.length - 1].time === c.time) {
      dupes++;
      continue;
    }
    deduped.push(c);
  }
  if (dupes) result.warnings.push(`${dupes} duplicate timestamp(s) dropped.`);
  if (!deduped.length && !result.errors.length) result.errors.push("File contains no data rows.");

  result.data = deduped;
  return result;
}

export async function parseZonesCsv(file: File): Promise<CsvParseResult<Zone>> {
  const result: CsvParseResult<Zone> = { data: [], errors: [], warnings: [] };
  let parsed: Papa.ParseResult<Record<string, string>>;
  try {
    parsed = await parseFile(file);
  } catch (e) {
    result.errors.push(`Could not read file: ${e instanceof Error ? e.message : String(e)}`);
    return result;
  }

  const columnError = checkColumns(parsed.meta.fields ?? [], ZONE_REQUIRED_COLUMNS);
  if (columnError) {
    result.errors.push(`Zones CSV: ${columnError}`);
    return result;
  }

  const zones: Zone[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < parsed.data.length; i++) {
    const r = zoneRowSchema.safeParse(parsed.data[i]);
    if (!r.success) {
      if (result.errors.length < MAX_ERRORS) {
        const issue = r.error.issues[0];
        result.errors.push(`Line ${i + 2}: ${issue.path.join(".") || "row"} — ${issue.message}`);
      }
      continue;
    }
    const row = r.data;
    if (seen.has(row.zone_id)) {
      result.warnings.push(`Line ${i + 2}: duplicate zone_id '${row.zone_id}' skipped.`);
      continue;
    }
    seen.add(row.zone_id);
    zones.push({
      ...row,
      trend_aligned: typeof row.trend_aligned === "boolean" ? row.trend_aligned : null,
      weekly_in_zone: typeof row.weekly_in_zone === "boolean" ? row.weekly_in_zone : null,
      weekly_zone_fresh: typeof row.weekly_zone_fresh === "boolean" ? row.weekly_zone_fresh : null,
      weekly_confirmed: typeof row.weekly_confirmed === "boolean" ? row.weekly_confirmed : null,
    });
  }

  if (result.errors.length >= MAX_ERRORS) {
    result.errors.push("Too many invalid rows — fix the file and re-upload.");
    return result;
  }
  if (!zones.length && !result.errors.length) result.errors.push("File contains no data rows.");

  zones.sort((a, b) => a.formation_date - b.formation_date);
  result.data = zones;
  return result;
}
