"use client";

/** Hover tooltip showing zone details, positioned near the crosshair. */
import { formatDate, formatNum } from "@/lib/utils";
import { normalizeScore } from "@/lib/zoneRender";
import type { Zone } from "@/types";

export interface TooltipState {
  x: number;
  y: number;
  zone: Zone;
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium text-foreground">{value}</span>
    </div>
  );
}

export function ZoneTooltip({ state, container }: { state: TooltipState; container: HTMLElement | null }) {
  const { x, y, zone } = state;
  const width = container?.clientWidth ?? 800;
  const height = container?.clientHeight ?? 500;
  const left = x + 240 > width ? x - 232 : x + 14;
  const top = Math.min(y + 14, Math.max(8, height - 260));

  const isSupply = zone.type === "SUPPLY";

  return (
    <div
      className="pointer-events-none absolute z-20 w-[220px] rounded-md border border-border bg-card/95 p-2.5 text-xs shadow-xl backdrop-blur"
      style={{ left, top }}
    >
      <div className="mb-1.5 flex items-center justify-between">
        <span className="font-mono font-semibold text-foreground">{zone.zone_id}</span>
        <span
          className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
            isSupply ? "bg-supply/20 text-supply" : "bg-demand/20 text-demand"
          }`}
        >
          {zone.type}
        </span>
      </div>
      <div className="space-y-0.5">
        <Row label="Structure" value={zone.structure} />
        <Row label="Range" value={`${formatNum(zone.bottom)} – ${formatNum(zone.top)}`} />
        <Row label="Strength" value={formatNum(zone.strength)} />
        <Row label="Quality" value={`${formatNum(zone.quality_score)} (${Math.round(normalizeScore(zone.quality_score) * 100)}%)`} />
        <Row label="Freshness" value={formatNum(zone.freshness_score)} />
        <Row label="Status" value={zone.status} />
        <Row label="Formed" value={formatDate(zone.formation_date)} />
        <Row label="Tests" value={String(zone.test_count ?? 0)} />
        <Row label="Wk confluence" value={formatNum(zone.weekly_confluence_score)} />
        {zone.invalidation_date !== null && <Row label="Invalidated" value={formatDate(zone.invalidation_date)} />}
      </div>
    </div>
  );
}
