/** Indicator framework: SMA, EMA, ATR, VWMA-style volume. Pure + O(n). */
import type { Candle } from "@/types";

export interface IndicatorPoint {
  time: number;
  value: number;
}

export function sma(candles: Candle[], period: number): IndicatorPoint[] {
  const out: IndicatorPoint[] = [];
  let sum = 0;
  for (let i = 0; i < candles.length; i++) {
    sum += candles[i].close;
    if (i >= period) sum -= candles[i - period].close;
    if (i >= period - 1) out.push({ time: candles[i].time, value: sum / period });
  }
  return out;
}

export function ema(candles: Candle[], period: number): IndicatorPoint[] {
  if (!candles.length) return [];
  const out: IndicatorPoint[] = [];
  const k = 2 / (period + 1);
  let prev = candles[0].close;
  for (let i = 0; i < candles.length; i++) {
    prev = i === 0 ? candles[0].close : candles[i].close * k + prev * (1 - k);
    if (i >= period - 1) out.push({ time: candles[i].time, value: prev });
  }
  return out;
}

export function atr(candles: Candle[], period = 14): IndicatorPoint[] {
  if (candles.length < 2) return [];
  const out: IndicatorPoint[] = [];
  let prevAtr = 0;
  for (let i = 1; i < candles.length; i++) {
    const c = candles[i];
    const prevClose = candles[i - 1].close;
    const tr = Math.max(c.high - c.low, Math.abs(c.high - prevClose), Math.abs(c.low - prevClose));
    if (i <= period) {
      prevAtr += tr;
      if (i === period) {
        prevAtr /= period;
        out.push({ time: c.time, value: prevAtr });
      }
    } else {
      prevAtr = (prevAtr * (period - 1) + tr) / period;
      out.push({ time: c.time, value: prevAtr });
    }
  }
  return out;
}

export interface VolumePoint {
  time: number;
  value: number;
  color: string;
}

export function volumeSeries(candles: Candle[], upColor: string, downColor: string): VolumePoint[] {
  return candles.map((c) => ({
    time: c.time,
    value: c.volume,
    color: c.close >= c.open ? upColor : downColor,
  }));
}

/** Registry so new indicators can be plugged in without touching the chart. */
export interface IndicatorDef {
  id: string;
  label: string;
  kind: "overlay" | "pane";
  color: string;
  compute: (candles: Candle[]) => IndicatorPoint[];
}

export const INDICATOR_REGISTRY: IndicatorDef[] = [
  { id: "ema20", label: "EMA 20", kind: "overlay", color: "#f59e0b", compute: (c) => ema(c, 20) },
  { id: "ema50", label: "EMA 50", kind: "overlay", color: "#8b5cf6", compute: (c) => ema(c, 50) },
  { id: "sma200", label: "SMA 200", kind: "overlay", color: "#3b82f6", compute: (c) => sma(c, 200) },
  { id: "atr14", label: "ATR 14", kind: "pane", color: "#06b6d4", compute: (c) => atr(c, 14) },
];
