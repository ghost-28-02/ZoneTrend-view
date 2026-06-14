/** UI state: panels, indicator toggles, zone highlight/focus requests. */
import { create } from "zustand";

export type BottomTab = "table" | "analytics";

interface UiState {
  sidebarOpen: boolean;
  bottomTab: BottomTab;
  bottomOpen: boolean;
  /** Enabled indicator ids from INDICATOR_REGISTRY. */
  indicators: string[];
  showVolume: boolean;
  highlightedZoneId: string | null;
  /** Incremented every focus request so the chart reacts even for the same zone. */
  focusNonce: number;
  focusZoneId: string | null;

  toggleSidebar: () => void;
  setBottomTab: (tab: BottomTab) => void;
  setBottomOpen: (open: boolean) => void;
  toggleIndicator: (id: string) => void;
  setShowVolume: (v: boolean) => void;
  focusZone: (zoneId: string) => void;
  setHighlightedZone: (zoneId: string | null) => void;
}

export const useUiStore = create<UiState>((set) => ({
  sidebarOpen: true,
  bottomTab: "table",
  bottomOpen: true,
  indicators: [],
  showVolume: true,
  highlightedZoneId: null,
  focusNonce: 0,
  focusZoneId: null,

  toggleSidebar: () => set((s) => ({ sidebarOpen: !s.sidebarOpen })),
  setBottomTab: (bottomTab) => set({ bottomTab, bottomOpen: true }),
  setBottomOpen: (bottomOpen) => set({ bottomOpen }),
  toggleIndicator: (id) =>
    set((s) => ({
      indicators: s.indicators.includes(id) ? s.indicators.filter((x) => x !== id) : [...s.indicators, id],
    })),
  setShowVolume: (showVolume) => set({ showVolume }),
  focusZone: (zoneId) =>
    set((s) => ({ focusZoneId: zoneId, highlightedZoneId: zoneId, focusNonce: s.focusNonce + 1 })),
  setHighlightedZone: (highlightedZoneId) => set({ highlightedZoneId }),
}));
