"use client";

/** Bar replay (playback) — TradingView-style: pick a date, step or play. */
import { ChevronLeft, ChevronRight, Pause, Play, Square, TimerReset } from "lucide-react";
import { useEffect, useMemo, useRef } from "react";

import { Button } from "@/components/ui/button";
import { indexAtOrBefore } from "@/lib/utils";
import { useDataStore } from "@/stores/dataStore";
import { useReplayStore, type ReplaySpeed } from "@/stores/replayStore";

const SPEEDS: ReplaySpeed[] = [0.5, 1, 2, 5, 10];

export function ReplayControls() {
  const candles = useDataStore((s) => s.candles);
  const { enabled, index, playing, speed, enable, disable, setIndex, stepForward, stepBack, setPlaying, setSpeed } =
    useReplayStore();

  const maxIndex = candles.length - 1;
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const times = useMemo(() => candles.map((c) => c.time), [candles]);

  // playback engine
  useEffect(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    if (enabled && playing) {
      intervalRef.current = setInterval(() => {
        const s = useReplayStore.getState();
        if (s.index >= maxIndex) {
          s.setPlaying(false);
        } else {
          s.stepForward(maxIndex);
        }
      }, 1000 / speed);
    }
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [enabled, playing, speed, maxIndex]);

  if (!candles.length) return null;

  if (!enabled) {
    return (
      <Button
        variant="outline"
        size="sm"
        onClick={() => enable(Math.max(0, Math.floor(maxIndex * 0.3)))}
        title="Start bar replay"
      >
        <TimerReset className="mr-1.5 h-3.5 w-3.5" />
        Replay
      </Button>
    );
  }

  const current = candles[Math.min(index, maxIndex)];
  const dateStr = current ? new Date(current.time * 1000).toISOString().slice(0, 10) : "";

  return (
    <div className="flex items-center gap-1.5 rounded-md border border-border bg-card px-2 py-1">
      <span className="mr-1 text-[10px] font-semibold uppercase tracking-wide text-primary">Replay</span>

      <input
        type="date"
        value={dateStr}
        onChange={(e) => {
          const unix = Date.parse(`${e.target.value}T00:00:00Z`) / 1000;
          if (!Number.isNaN(unix)) {
            const idx = indexAtOrBefore(times, unix);
            setIndex(idx === -1 ? 0 : idx);
          }
        }}
        className="h-7 rounded border border-border bg-background px-1.5 text-xs text-foreground outline-none [color-scheme:dark]"
      />

      <Button variant="ghost" size="icon" onClick={stepBack} disabled={index <= 0} title="Previous bar">
        <ChevronLeft className="h-4 w-4" />
      </Button>
      <Button variant="ghost" size="icon" onClick={() => setPlaying(!playing)} title={playing ? "Pause" : "Play"}>
        {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
      </Button>
      <Button
        variant="ghost"
        size="icon"
        onClick={() => stepForward(maxIndex)}
        disabled={index >= maxIndex}
        title="Next bar"
      >
        <ChevronRight className="h-4 w-4" />
      </Button>

      <input
        type="range"
        min={0}
        max={maxIndex}
        value={Math.min(index, maxIndex)}
        onChange={(e) => setIndex(Number(e.target.value))}
        className="w-28 accent-[hsl(var(--primary))]"
        title="Scrub through history"
      />

      <select
        value={speed}
        onChange={(e) => setSpeed(Number(e.target.value) as ReplaySpeed)}
        className="h-7 rounded border border-border bg-background px-1 text-xs text-foreground outline-none"
        title="Playback speed"
      >
        {SPEEDS.map((s) => (
          <option key={s} value={s}>
            {s}×
          </option>
        ))}
      </select>

      <span className="font-mono text-[10px] text-muted-foreground">
        {Math.min(index, maxIndex) + 1}/{maxIndex + 1}
      </span>

      <Button variant="ghost" size="icon" onClick={disable} title="Exit replay">
        <Square className="h-3.5 w-3.5" />
      </Button>
    </div>
  );
}
