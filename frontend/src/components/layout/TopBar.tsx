"use client";

/** Top toolbar: symbol, timeframe switcher, replay, panel toggles, data load. */
import { BarChart3, PanelLeft, Table2, UploadCloud } from "lucide-react";
import { useMemo } from "react";

import { ReplayControls } from "@/components/replay/ReplayControls";
import { Button } from "@/components/ui/button";
import { availableTimeframes } from "@/lib/resample";
import { cn } from "@/lib/utils";
import { useDataStore } from "@/stores/dataStore";
import { useUiStore } from "@/stores/uiStore";

export function TopBar({ onOpenUpload }: { onOpenUpload: () => void }) {
  const symbol = useDataStore((s) => s.symbol);
  const timeframe = useDataStore((s) => s.timeframe);
  const baseTimeframe = useDataStore((s) => s.baseTimeframe);
  const setTimeframe = useDataStore((s) => s.setTimeframe);
  const candles = useDataStore((s) => s.candles);
  const mode = useDataStore((s) => s.mode);

  const toggleSidebar = useUiStore((s) => s.toggleSidebar);
  const bottomTab = useUiStore((s) => s.bottomTab);
  const bottomOpen = useUiStore((s) => s.bottomOpen);
  const setBottomTab = useUiStore((s) => s.setBottomTab);
  const setBottomOpen = useUiStore((s) => s.setBottomOpen);

  const timeframes = useMemo(() => availableTimeframes(baseTimeframe), [baseTimeframe]);
  const last = candles[candles.length - 1];

  return (
    <header className="flex h-12 shrink-0 items-center gap-2 border-b border-border bg-card/60 px-3">
      <Button variant="ghost" size="icon" onClick={toggleSidebar} title="Toggle sidebar">
        <PanelLeft className="h-4 w-4" />
      </Button>

      <div className="flex items-baseline gap-2">
        <h1 className="text-sm font-bold text-foreground">{symbol}</h1>
        {last && <span className="font-mono text-sm text-muted-foreground">{last.close.toFixed(2)}</span>}
        <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium uppercase text-muted-foreground">
          {mode} mode
        </span>
      </div>

      <div className="ml-2 flex items-center rounded-md border border-border p-0.5">
        {timeframes.map((tf) => (
          <button
            key={tf}
            onClick={() => setTimeframe(tf)}
            className={cn(
              "rounded px-2 py-1 text-[11px] font-medium transition-colors",
              tf === timeframe ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
            )}
          >
            {tf}
          </button>
        ))}
      </div>

      <div className="ml-auto flex items-center gap-2">
        <ReplayControls />

        <div className="flex items-center rounded-md border border-border p-0.5">
          <button
            onClick={() => (bottomOpen && bottomTab === "table" ? setBottomOpen(false) : setBottomTab("table"))}
            className={cn(
              "flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium",
              bottomOpen && bottomTab === "table"
                ? "bg-muted text-foreground"
                : "text-muted-foreground hover:text-foreground"
            )}
            title="Zone table"
          >
            <Table2 className="h-3.5 w-3.5" /> Zones
          </button>
          <button
            onClick={() => (bottomOpen && bottomTab === "analytics" ? setBottomOpen(false) : setBottomTab("analytics"))}
            className={cn(
              "flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium",
              bottomOpen && bottomTab === "analytics"
                ? "bg-muted text-foreground"
                : "text-muted-foreground hover:text-foreground"
            )}
            title="Analytics"
          >
            <BarChart3 className="h-3.5 w-3.5" /> Analytics
          </button>
        </div>

        <Button variant="outline" size="sm" onClick={onOpenUpload}>
          <UploadCloud className="mr-1.5 h-3.5 w-3.5" />
          Load data
        </Button>
      </div>
    </header>
  );
}
