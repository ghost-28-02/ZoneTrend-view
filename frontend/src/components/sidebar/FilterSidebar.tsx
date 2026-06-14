"use client";

/** Professional filter sidebar: type / structure / status / sliders / flags. */
import { RotateCcw } from "lucide-react";
import { useMemo } from "react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Slider } from "@/components/ui/slider";
import { INDICATOR_REGISTRY } from "@/lib/indicators";
import { cn } from "@/lib/utils";
import { useDataStore } from "@/stores/dataStore";
import { useFilterStore } from "@/stores/filterStore";
import { useUiStore } from "@/stores/uiStore";
import type { ZoneStatus, ZoneStructure, ZoneType } from "@/types";

const TYPES: ZoneType[] = ["SUPPLY", "DEMAND"];
const STRUCTURES: ZoneStructure[] = ["DBR", "DBD", "RBR", "RBD"];
const STATUSES: ZoneStatus[] = ["ACTIVE", "TESTED", "BROKEN"];

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2 border-b border-border px-3 py-3">
      <h4 className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{title}</h4>
      {children}
    </div>
  );
}

function Chip({
  active,
  onClick,
  color,
  children,
}: {
  active: boolean;
  onClick: () => void;
  color?: "supply" | "demand";
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "rounded border px-2 py-1 text-[11px] font-medium transition-colors",
        active
          ? color === "supply"
            ? "border-supply/60 bg-supply/15 text-supply"
            : color === "demand"
              ? "border-demand/60 bg-demand/15 text-demand"
              : "border-primary/60 bg-primary/15 text-primary"
          : "border-border text-muted-foreground hover:bg-muted"
      )}
    >
      {children}
    </button>
  );
}

export function FilterSidebar() {
  const f = useFilterStore();
  const zones = useDataStore((s) => s.zones);
  const indicators = useUiStore((s) => s.indicators);
  const toggleIndicator = useUiStore((s) => s.toggleIndicator);
  const showVolume = useUiStore((s) => s.showVolume);
  const setShowVolume = useUiStore((s) => s.setShowVolume);

  const maxStrength = useMemo(() => {
    const vals = zones.map((z) => z.strength ?? 0);
    return Math.max(10, Math.ceil(Math.max(0, ...vals)));
  }, [zones]);

  const maxQuality = useMemo(() => {
    const vals = zones.map((z) => z.quality_score ?? 0);
    const m = Math.max(0, ...vals);
    return m <= 1 ? 1 : Math.max(10, Math.ceil(m));
  }, [zones]);

  return (
    <aside className="flex h-full w-60 shrink-0 flex-col overflow-y-auto border-r border-border bg-card/50">
      <div className="flex items-center justify-between px-3 py-2.5">
        <h3 className="text-xs font-semibold text-foreground">Zone Filters</h3>
        <Button variant="ghost" size="icon" onClick={f.resetFilters} title="Reset filters">
          <RotateCcw className="h-3.5 w-3.5" />
        </Button>
      </div>

      <Section title="Zone Type">
        <div className="flex gap-1.5">
          {TYPES.map((t) => (
            <Chip
              key={t}
              active={f.types.includes(t)}
              onClick={() => f.toggleType(t)}
              color={t === "SUPPLY" ? "supply" : "demand"}
            >
              {t}
            </Chip>
          ))}
        </div>
      </Section>

      <Section title="Structure">
        <div className="flex flex-wrap gap-1.5">
          {STRUCTURES.map((s) => (
            <Chip key={s} active={f.structures.includes(s)} onClick={() => f.toggleStructure(s)}>
              {s}
            </Chip>
          ))}
        </div>
      </Section>

      <Section title="Status">
        <div className="flex flex-wrap gap-1.5">
          {STATUSES.map((s) => (
            <Chip key={s} active={f.statuses.includes(s)} onClick={() => f.toggleStatus(s)}>
              {s}
            </Chip>
          ))}
        </div>
      </Section>

      <Section title="Score Thresholds">
        <Slider
          label="Min strength"
          value={f.minStrength}
          min={0}
          max={maxStrength}
          step={maxStrength <= 1 ? 0.05 : 0.1}
          onChange={f.setMinStrength}
        />
        <Slider
          label="Min quality"
          value={f.minQuality}
          min={0}
          max={maxQuality}
          step={maxQuality <= 1 ? 0.05 : 0.1}
          onChange={f.setMinQuality}
        />
      </Section>

      <Section title="Flags">
        <Checkbox
          id="weekly-confirmed"
          label="Weekly confirmed only"
          checked={f.weeklyConfirmedOnly}
          onChange={(e) => f.setWeeklyConfirmedOnly(e.target.checked)}
        />
        <Checkbox
          id="fresh-only"
          label="Fresh zones only (0 tests)"
          checked={f.freshOnly}
          onChange={(e) => f.setFreshOnly(e.target.checked)}
        />
      </Section>

      <Section title="Indicators">
        <Checkbox id="vol" label="Volume" checked={showVolume} onChange={(e) => setShowVolume(e.target.checked)} />
        {INDICATOR_REGISTRY.map((def) => (
          <Checkbox
            key={def.id}
            id={`ind-${def.id}`}
            label={def.label}
            checked={indicators.includes(def.id)}
            onChange={() => toggleIndicator(def.id)}
          />
        ))}
      </Section>
    </aside>
  );
}
