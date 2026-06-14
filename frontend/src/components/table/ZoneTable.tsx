"use client";

/** Searchable, sortable, virtualized zone table. Row click focuses the chart. */
import { useVirtualizer } from "@tanstack/react-virtual";
import { ArrowDown, ArrowUp, Search } from "lucide-react";
import { useMemo, useRef, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { cn, formatDate, formatNum } from "@/lib/utils";
import { filterZones } from "@/lib/zoneFilter";
import { useDataStore } from "@/stores/dataStore";
import { useFilterStore } from "@/stores/filterStore";
import { useReplayStore } from "@/stores/replayStore";
import { useUiStore } from "@/stores/uiStore";
import type { Zone } from "@/types";

type SortKey = "zone_id" | "type" | "structure" | "strength" | "quality_score" | "status" | "formation_date" | "test_count";

const COLUMNS: { key: SortKey; label: string; width: string }[] = [
  { key: "zone_id", label: "Zone ID", width: "w-[18%]" },
  { key: "type", label: "Type", width: "w-[10%]" },
  { key: "structure", label: "Structure", width: "w-[10%]" },
  { key: "strength", label: "Strength", width: "w-[12%]" },
  { key: "quality_score", label: "Quality", width: "w-[12%]" },
  { key: "status", label: "Status", width: "w-[12%]" },
  { key: "formation_date", label: "Formed", width: "w-[14%]" },
  { key: "test_count", label: "Tests", width: "w-[8%]" },
];

export function ZoneTable() {
  const zones = useDataStore((s) => s.zones);
  const candles = useDataStore((s) => s.candles);
  const filters = useFilterStore();
  const replayEnabled = useReplayStore((s) => s.enabled);
  const replayIndex = useReplayStore((s) => s.index);
  const focusZone = useUiStore((s) => s.focusZone);
  const highlightedZoneId = useUiStore((s) => s.highlightedZoneId);

  const [sortKey, setSortKey] = useState<SortKey>("formation_date");
  const [sortAsc, setSortAsc] = useState(false);

  const replayTime =
    replayEnabled && candles.length ? candles[Math.min(replayIndex, candles.length - 1)].time : null;

  const rows = useMemo(() => {
    const filtered = filterZones(zones, filters, replayTime);
    const sorted = [...filtered].sort((a, b) => {
      const av = a[sortKey];
      const bv = b[sortKey];
      let cmp: number;
      if (av === null || av === undefined) cmp = bv === null || bv === undefined ? 0 : -1;
      else if (bv === null || bv === undefined) cmp = 1;
      else if (typeof av === "string") cmp = av.localeCompare(String(bv));
      else cmp = (av as number) - (bv as number);
      return sortAsc ? cmp : -cmp;
    });
    return sorted;
  }, [zones, filters, replayTime, sortKey, sortAsc]);

  const scrollRef = useRef<HTMLDivElement>(null);
  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => 32,
    overscan: 15,
  });

  const onSort = (key: SortKey) => {
    if (key === sortKey) setSortAsc((v) => !v);
    else {
      setSortKey(key);
      setSortAsc(true);
    }
  };

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-2 border-b border-border px-3 py-2">
        <Search className="h-3.5 w-3.5 text-muted-foreground" />
        <Input
          placeholder="Search zones (id, type, structure, status)…"
          value={filters.search}
          onChange={(e) => filters.setSearch(e.target.value)}
          className="max-w-xs border-0 bg-transparent focus-visible:ring-0"
        />
        <span className="ml-auto text-[11px] text-muted-foreground">
          {rows.length} / {zones.length} zones
        </span>
      </div>

      <div className="flex border-b border-border bg-muted/30 px-3 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
        {COLUMNS.map((col) => (
          <button
            key={col.key}
            onClick={() => onSort(col.key)}
            className={cn("flex items-center gap-1 py-1.5 text-left hover:text-foreground", col.width)}
          >
            {col.label}
            {sortKey === col.key && (sortAsc ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />)}
          </button>
        ))}
      </div>

      <div ref={scrollRef} className="flex-1 overflow-y-auto">
        <div style={{ height: virtualizer.getTotalSize(), position: "relative" }}>
          {virtualizer.getVirtualItems().map((vi) => {
            const z: Zone = rows[vi.index];
            const highlighted = z.zone_id === highlightedZoneId;
            return (
              <button
                key={z.zone_id}
                onClick={() => focusZone(z.zone_id)}
                className={cn(
                  "absolute left-0 flex w-full items-center px-3 text-left text-xs transition-colors hover:bg-muted/60",
                  highlighted && "bg-primary/10",
                  vi.index % 2 === 1 && !highlighted && "bg-muted/20"
                )}
                style={{ top: 0, transform: `translateY(${vi.start}px)`, height: vi.size }}
              >
                <span className="w-[18%] truncate font-mono text-foreground">{z.zone_id}</span>
                <span className="w-[10%]">
                  <Badge variant={z.type === "SUPPLY" ? "supply" : "demand"}>{z.type}</Badge>
                </span>
                <span className="w-[10%] font-mono text-muted-foreground">{z.structure}</span>
                <span className="w-[12%] font-mono text-foreground">{formatNum(z.strength)}</span>
                <span className="w-[12%] font-mono text-foreground">{formatNum(z.quality_score)}</span>
                <span className="w-[12%]">
                  <Badge
                    variant={z.status === "ACTIVE" ? "demand" : z.status === "BROKEN" ? "supply" : "muted"}
                  >
                    {z.status}
                  </Badge>
                </span>
                <span className="w-[14%] font-mono text-muted-foreground">{formatDate(z.formation_date)}</span>
                <span className="w-[8%] font-mono text-foreground">{z.test_count ?? 0}</span>
              </button>
            );
          })}
        </div>
        {!rows.length && (
          <p className="px-3 py-6 text-center text-xs text-muted-foreground">No zones match the current filters.</p>
        )}
      </div>
    </div>
  );
}
