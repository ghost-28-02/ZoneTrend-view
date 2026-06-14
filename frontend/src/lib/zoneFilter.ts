/** Pure zone filtering + stats (memoize at call sites). */
import type { Zone, ZoneFilters, ZoneStats } from "@/types";

export function filterZones(zones: Zone[], f: ZoneFilters, replayTime: number | null): Zone[] {
  const search = f.search.trim().toLowerCase();
  return zones.filter((z) => {
    if (!f.types.includes(z.type)) return false;
    if (!f.structures.includes(z.structure)) return false;
    if (!f.statuses.includes(z.status)) return false;
    if (f.minStrength > 0 && (z.strength ?? 0) < f.minStrength) return false;
    if (f.minQuality > 0 && (z.quality_score ?? 0) < f.minQuality) return false;
    if (f.weeklyConfirmedOnly && !z.weekly_confirmed) return false;
    if (f.freshOnly && (z.test_count ?? 0) !== 0) return false;
    if (
      search &&
      !z.zone_id.toLowerCase().includes(search) &&
      !z.structure.toLowerCase().includes(search) &&
      !z.type.toLowerCase().includes(search) &&
      !z.status.toLowerCase().includes(search)
    )
      return false;
    if (replayTime !== null) {
      // Playback: zone exists only after formation and before invalidation.
      if (z.formation_date > replayTime) return false;
      if (z.invalidation_date !== null && z.invalidation_date <= replayTime) return false;
    }
    return true;
  });
}

export function computeStats(zones: Zone[]): ZoneStats {
  const strengths: number[] = [];
  const qualities: number[] = [];
  const byStructure: Record<string, number> = {};
  let active = 0,
    tested = 0,
    broken = 0,
    supply = 0,
    demand = 0,
    fresh = 0,
    weeklyConfirmed = 0;

  for (const z of zones) {
    if (z.status === "ACTIVE") active++;
    else if (z.status === "TESTED") tested++;
    else if (z.status === "BROKEN") broken++;
    if (z.type === "SUPPLY") supply++;
    else demand++;
    if ((z.test_count ?? 0) === 0) fresh++;
    if (z.weekly_confirmed) weeklyConfirmed++;
    if (z.strength !== null) strengths.push(z.strength);
    if (z.quality_score !== null) qualities.push(z.quality_score);
    byStructure[z.structure] = (byStructure[z.structure] ?? 0) + 1;
  }

  const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

  return {
    total: zones.length,
    active,
    tested,
    broken,
    supply,
    demand,
    avgStrength: avg(strengths),
    avgQuality: avg(qualities),
    fresh,
    weeklyConfirmed,
    byStructure,
  };
}
