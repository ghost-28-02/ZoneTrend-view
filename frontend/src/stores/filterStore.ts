/** Zone filter state (sidebar). */
import { create } from "zustand";

import type { ZoneFilters, ZoneStatus, ZoneStructure, ZoneType } from "@/types";
import { DEFAULT_FILTERS } from "@/types";

interface FilterState extends ZoneFilters {
  toggleType: (t: ZoneType) => void;
  toggleStructure: (s: ZoneStructure) => void;
  toggleStatus: (s: ZoneStatus) => void;
  setMinStrength: (v: number) => void;
  setMinQuality: (v: number) => void;
  setWeeklyConfirmedOnly: (v: boolean) => void;
  setFreshOnly: (v: boolean) => void;
  setSearch: (v: string) => void;
  resetFilters: () => void;
}

function toggle<T>(list: T[], item: T): T[] {
  return list.includes(item) ? list.filter((x) => x !== item) : [...list, item];
}

export const useFilterStore = create<FilterState>((set) => ({
  ...DEFAULT_FILTERS,

  toggleType: (t) => set((s) => ({ types: toggle(s.types, t) })),
  toggleStructure: (st) => set((s) => ({ structures: toggle(s.structures, st) })),
  toggleStatus: (st) => set((s) => ({ statuses: toggle(s.statuses, st) })),
  setMinStrength: (minStrength) => set({ minStrength }),
  setMinQuality: (minQuality) => set({ minQuality }),
  setWeeklyConfirmedOnly: (weeklyConfirmedOnly) => set({ weeklyConfirmedOnly }),
  setFreshOnly: (freshOnly) => set({ freshOnly }),
  setSearch: (search) => set({ search }),
  resetFilters: () => set({ ...DEFAULT_FILTERS }),
}));
