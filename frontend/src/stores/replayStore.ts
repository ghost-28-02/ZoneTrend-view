/** Bar-replay (playback) engine state. */
import { create } from "zustand";

export type ReplaySpeed = 0.5 | 1 | 2 | 5 | 10;

interface ReplayState {
  enabled: boolean;
  /** Index of the last visible candle (into the active candle array). */
  index: number;
  playing: boolean;
  speed: ReplaySpeed;

  enable: (startIndex: number) => void;
  disable: () => void;
  setIndex: (i: number) => void;
  stepForward: (max: number) => void;
  stepBack: () => void;
  setPlaying: (p: boolean) => void;
  setSpeed: (s: ReplaySpeed) => void;
}

export const useReplayStore = create<ReplayState>((set) => ({
  enabled: false,
  index: 0,
  playing: false,
  speed: 1,

  enable: (startIndex) => set({ enabled: true, index: Math.max(0, startIndex), playing: false }),
  disable: () => set({ enabled: false, playing: false }),
  setIndex: (index) => set({ index: Math.max(0, index) }),
  stepForward: (max) => set((s) => ({ index: Math.min(max, s.index + 1) })),
  stepBack: () => set((s) => ({ index: Math.max(0, s.index - 1) })),
  setPlaying: (playing) => set({ playing }),
  setSpeed: (speed) => set({ speed }),
}));
