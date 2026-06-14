"use client";

/** Statistics dashboard: stat cards + structure/status/quality charts. */
import { useMemo } from "react";
import {
  Bar,
  BarChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip as ChartTooltip,
  XAxis,
  YAxis,
} from "recharts";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatNum } from "@/lib/utils";
import { computeStats, filterZones } from "@/lib/zoneFilter";
import { normalizeScore } from "@/lib/zoneRender";
import { useDataStore } from "@/stores/dataStore";
import { useFilterStore } from "@/stores/filterStore";
import { useReplayStore } from "@/stores/replayStore";

const SUPPLY = "#ef4444";
const DEMAND = "#22c55e";
const ACCENT = "#3b82f6";
const MUTED = "#6b7280";

function Stat({ label, value, accent }: { label: string; value: string; accent?: string }) {
  return (
    <Card>
      <CardContent className="p-3">
        <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
        <p className="mt-0.5 font-mono text-lg font-semibold" style={accent ? { color: accent } : undefined}>
          {value}
        </p>
      </CardContent>
    </Card>
  );
}

const tooltipStyle = {
  backgroundColor: "hsl(222 22% 11%)",
  border: "1px solid hsl(220 14% 22%)",
  borderRadius: 6,
  fontSize: 12,
};

export function AnalyticsPanel() {
  const zones = useDataStore((s) => s.zones);
  const candles = useDataStore((s) => s.candles);
  const filters = useFilterStore();
  const replayEnabled = useReplayStore((s) => s.enabled);
  const replayIndex = useReplayStore((s) => s.index);

  const replayTime =
    replayEnabled && candles.length ? candles[Math.min(replayIndex, candles.length - 1)].time : null;

  const filtered = useMemo(() => filterZones(zones, filters, replayTime), [zones, filters, replayTime]);
  const stats = useMemo(() => computeStats(filtered), [filtered]);

  const structureData = useMemo(
    () =>
      ["DBR", "DBD", "RBR", "RBD"].map((s) => ({
        name: s,
        count: stats.byStructure[s] ?? 0,
        fill: s.endsWith("R") ? DEMAND : SUPPLY,
      })),
    [stats]
  );

  const statusData = useMemo(
    () => [
      { name: "Active", value: stats.active, fill: DEMAND },
      { name: "Tested", value: stats.tested, fill: ACCENT },
      { name: "Broken", value: stats.broken, fill: SUPPLY },
    ],
    [stats]
  );

  const qualityHistogram = useMemo(() => {
    const buckets = Array.from({ length: 10 }, (_, i) => ({
      name: `${i * 10}–${i * 10 + 10}`,
      count: 0,
    }));
    for (const z of filtered) {
      const q = normalizeScore(z.quality_score);
      buckets[Math.min(9, Math.floor(q * 10))].count++;
    }
    return buckets;
  }, [filtered]);

  return (
    <div className="h-full overflow-y-auto p-3">
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-9">
        <Stat label="Total Zones" value={String(stats.total)} />
        <Stat label="Active" value={String(stats.active)} accent={DEMAND} />
        <Stat label="Supply" value={String(stats.supply)} accent={SUPPLY} />
        <Stat label="Demand" value={String(stats.demand)} accent={DEMAND} />
        <Stat label="Avg Strength" value={formatNum(stats.avgStrength)} />
        <Stat label="Avg Quality" value={formatNum(stats.avgQuality)} />
        <Stat label="Fresh" value={String(stats.fresh)} accent={ACCENT} />
        <Stat label="Broken" value={String(stats.broken)} accent={SUPPLY} />
        <Stat label="Wk Confirmed" value={String(stats.weeklyConfirmed)} accent={ACCENT} />
      </div>

      <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="text-xs text-muted-foreground">Zones by Structure</CardTitle>
          </CardHeader>
          <CardContent className="h-44">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={structureData} margin={{ top: 4, right: 8, bottom: 0, left: -24 }}>
                <XAxis dataKey="name" stroke={MUTED} fontSize={11} tickLine={false} axisLine={false} />
                <YAxis stroke={MUTED} fontSize={11} tickLine={false} axisLine={false} allowDecimals={false} />
                <ChartTooltip contentStyle={tooltipStyle} cursor={{ fill: "rgba(107,114,128,0.1)" }} />
                <Bar dataKey="count" radius={[3, 3, 0, 0]}>
                  {structureData.map((d) => (
                    <Cell key={d.name} fill={d.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-xs text-muted-foreground">Status Distribution</CardTitle>
          </CardHeader>
          <CardContent className="h-44">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={statusData} dataKey="value" nameKey="name" innerRadius={35} outerRadius={60} paddingAngle={3}>
                  {statusData.map((d) => (
                    <Cell key={d.name} fill={d.fill} stroke="transparent" />
                  ))}
                </Pie>
                <ChartTooltip contentStyle={tooltipStyle} />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-xs text-muted-foreground">Quality Score Distribution (%)</CardTitle>
          </CardHeader>
          <CardContent className="h-44">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={qualityHistogram} margin={{ top: 4, right: 8, bottom: 0, left: -24 }}>
                <XAxis dataKey="name" stroke={MUTED} fontSize={9} tickLine={false} axisLine={false} />
                <YAxis stroke={MUTED} fontSize={11} tickLine={false} axisLine={false} allowDecimals={false} />
                <ChartTooltip contentStyle={tooltipStyle} cursor={{ fill: "rgba(107,114,128,0.1)" }} />
                <Bar dataKey="count" fill={ACCENT} radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
