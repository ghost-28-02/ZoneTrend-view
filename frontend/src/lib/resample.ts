/** Resamples candles to a larger timeframe (multi-timeframe support, CSV mode). */
import type { Candle, Timeframe } from "@/types";
import { TIMEFRAME_SECONDS } from "@/types";

function bucketStart(time: number, tf: Timeframe): number {
  if (tf === "1W") {
    // ISO week: snap to Monday 00:00 UTC
    const d = new Date(time * 1000);
    const day = (d.getUTCDay() + 6) % 7; // Mon=0
    d.setUTCHours(0, 0, 0, 0);
    d.setUTCDate(d.getUTCDate() - day);
    return Math.floor(d.getTime() / 1000);
  }
  const secs = TIMEFRAME_SECONDS[tf];
  return Math.floor(time / secs) * secs;
}

export function resample(candles: Candle[], from: Timeframe, to: Timeframe): Candle[] {
  if (from === to) return candles;
  if (TIMEFRAME_SECONDS[to] < TIMEFRAME_SECONDS[from]) return candles; // cannot downsample

  const out: Candle[] = [];
  let current: Candle | null = null;
  let currentBucket = -1;

  for (const c of candles) {
    const bucket = bucketStart(c.time, to);
    if (bucket !== currentBucket) {
      if (current) out.push(current);
      current = { time: bucket, open: c.open, high: c.high, low: c.low, close: c.close, volume: c.volume };
      currentBucket = bucket;
    } else if (current) {
      current.high = Math.max(current.high, c.high);
      current.low = Math.min(current.low, c.low);
      current.close = c.close;
      current.volume += c.volume;
    }
  }
  if (current) out.push(current);
  return out;
}

/** Timeframes a base timeframe can be aggregated into. */
export function availableTimeframes(base: Timeframe): Timeframe[] {
  const baseSecs = TIMEFRAME_SECONDS[base];
  return (Object.keys(TIMEFRAME_SECONDS) as Timeframe[]).filter(
    (tf) => TIMEFRAME_SECONDS[tf] >= baseSecs && TIMEFRAME_SECONDS[tf] % baseSecs === 0
  );
}
