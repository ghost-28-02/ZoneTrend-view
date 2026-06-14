"use client";

/** API mode: polls the provider for the latest candle(s) and appends them. */
import { useEffect } from "react";

import { API_URL, api } from "@/lib/api";
import { useDataStore } from "@/stores/dataStore";
import { useReplayStore } from "@/stores/replayStore";

const REFRESH_MS = 30_000;

export function useAutoRefresh() {
  const mode = useDataStore((s) => s.mode);
  const symbol = useDataStore((s) => s.symbol);
  const baseTimeframe = useDataStore((s) => s.baseTimeframe);
  const hasData = useDataStore((s) => s.baseCandles.length > 0);
  const replayEnabled = useReplayStore((s) => s.enabled);

  useEffect(() => {
    if (mode !== "api" || !API_URL || !hasData || replayEnabled) return;

    let cancelled = false;
    const tick = async () => {
      try {
        const latest = await api.latest(symbol, baseTimeframe, 2);
        if (cancelled) return;
        const { appendCandle } = useDataStore.getState();
        for (const c of latest) appendCandle(c);
      } catch {
        /* provider not configured or transient failure — keep polling */
      }
    };

    const interval = setInterval(tick, REFRESH_MS);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [mode, symbol, baseTimeframe, hasData, replayEnabled]);
}
