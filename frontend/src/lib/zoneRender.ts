/** Maps domain zones → render models (colors/opacity/border from scores). */
import type { RenderZone } from "@/components/chart/zonesPrimitive";
import type { Zone } from "@/types";

import { clamp, indexAtOrBefore } from "./utils";

/** Normalizes a score that may be on a 0–1, 0–10 or 0–100 scale into 0–1. */
export function normalizeScore(v: number | null | undefined): number {
  if (v === null || v === undefined || !Number.isFinite(v)) return 0.5;
  if (v <= 1) return clamp(v, 0, 1);
  if (v <= 10) return clamp(v / 10, 0, 1);
  return clamp(v / 100, 0, 1);
}

const SUPPLY_RGB = "239, 68, 68"; // red-500
const DEMAND_RGB = "34, 197, 94"; // green-500

export function buildRenderZones(
  zones: Zone[],
  times: Float64Array,
  lastIndex: number,
  highlightedZoneId: string | null
): RenderZone[] {
  const out: RenderZone[] = [];
  for (const z of zones) {
    let startLogical = indexAtOrBefore(times, z.formation_date);
    if (startLogical === -1) startLogical = 0;

    let endLogical = lastIndex;
    let extendRight = z.invalidation_date === null;
    if (z.invalidation_date !== null) {
      const invIdx = indexAtOrBefore(times, z.invalidation_date);
      endLogical = invIdx === -1 ? lastIndex : Math.min(invIdx, lastIndex);
    }
    // During replay an un-invalidated zone still ends at the current candle.
    if (extendRight && lastIndex < times.length - 1) {
      extendRight = false;
      endLogical = lastIndex;
    }

    const rgb = z.type === "SUPPLY" ? SUPPLY_RGB : DEMAND_RGB;
    const quality = normalizeScore(z.quality_score);
    const strength = normalizeScore(z.strength);
    const fillOpacity = 0.06 + 0.22 * quality; // opacity ∝ quality_score
    const borderOpacity = 0.45 + 0.45 * quality;
    const highlighted = z.zone_id === highlightedZoneId;

    out.push({
      id: z.zone_id,
      startLogical,
      endLogical,
      extendRight,
      top: z.top,
      bottom: z.bottom,
      fillColor: `rgba(${rgb}, ${highlighted ? Math.min(0.5, fillOpacity + 0.15) : fillOpacity})`,
      borderColor: `rgba(${rgb}, ${borderOpacity})`,
      lineWidth: 1 + 2.5 * strength, // thickness ∝ strength
      dashed: z.status !== "ACTIVE", // dashed when not active
      highlighted,
    });
  }
  return out;
}
