/** Loaded market data: candles + zones, source mode, symbol/timeframe. */
import { create } from "zustand";

import { resample } from "@/lib/resample";
import type { Candle, DataMode, Timeframe, Zone } from "@/types";

interface DataState {
  mode: DataMode;
  symbol: string;
  baseTimeframe: Timeframe;
  timeframe: Timeframe;
  /** Candles at base timeframe (as uploaded / fetched). */
  baseCandles: Candle[];
  /** Candles at the active timeframe (resampled view). */
  candles: Candle[];
  zones: Zone[];
  loading: boolean;
  error: string | null;

  setMode: (mode: DataMode) => void;
  setSymbol: (symbol: string) => void;
  setCandles: (candles: Candle[], baseTimeframe: Timeframe) => void;
  appendCandle: (candle: Candle) => void;
  setZones: (zones: Zone[]) => void;
  setTimeframe: (tf: Timeframe) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  reset: () => void;
}

export const useDataStore = create<DataState>((set, get) => ({
  mode: "csv",
  symbol: "SYMBOL",
  baseTimeframe: "1D",
  timeframe: "1D",
  baseCandles: [],
  candles: [],
  zones: [],
  loading: false,
  error: null,

  setMode: (mode) => set({ mode }),
  setSymbol: (symbol) => set({ symbol }),

  setCandles: (candles, baseTimeframe) =>
    set({
      baseCandles: candles,
      baseTimeframe,
      timeframe: baseTimeframe,
      candles,
      error: null,
    }),

  appendCandle: (candle) => {
    const { baseCandles, baseTimeframe, timeframe } = get();
    const last = baseCandles[baseCandles.length - 1];
    let nextBase: Candle[];
    if (last && last.time === candle.time) {
      nextBase = [...baseCandles.slice(0, -1), candle];
    } else if (!last || candle.time > last.time) {
      nextBase = [...baseCandles, candle];
    } else {
      return; // out-of-order update ignored
    }
    set({
      baseCandles: nextBase,
      candles: timeframe === baseTimeframe ? nextBase : resample(nextBase, baseTimeframe, timeframe),
    });
  },

  setZones: (zones) => set({ zones }),

  setTimeframe: (tf) => {
    const { baseCandles, baseTimeframe } = get();
    set({ timeframe: tf, candles: resample(baseCandles, baseTimeframe, tf) });
  },

  setLoading: (loading) => set({ loading }),
  setError: (error) => set({ error }),

  reset: () =>
    set({ baseCandles: [], candles: [], zones: [], error: null, loading: false }),
}));
