"use client";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { TrainingMode } from "@/engines/scramble-engine";

export type Action =
  | "newScramble"
  | "cancel"
  | "deleteLast"
  | "penaltyOk"
  | "penaltyPlus2"
  | "penaltyDnf"
  | "fullscreen";

/** Key bindings use KeyboardEvent.code plus modifiers, e.g. "KeyR", "Ctrl+KeyZ", "Alt+Digit2". */
export const DEFAULT_KEYS: Record<Action, string> = {
  newScramble: "KeyR",
  cancel: "Escape",
  deleteLast: "Ctrl+KeyZ",
  penaltyOk: "Alt+Digit1",
  penaltyPlus2: "Alt+Digit2",
  penaltyDnf: "Alt+Digit3",
  fullscreen: "KeyF",
};

export const ACTION_LABELS: Record<Action, string> = {
  newScramble: "New scramble",
  cancel: "Cancel / reset",
  deleteLast: "Delete last solve",
  penaltyOk: "Last solve: OK",
  penaltyPlus2: "Last solve: +2",
  penaltyDnf: "Last solve: DNF",
  fullscreen: "Toggle focus / fullscreen",
};

export interface Settings {
  inspection: boolean;
  inspectionAlerts: boolean;
  inspectionSound: boolean;
  holdToStartMs: number;
  precision: 2 | 3;
  stopKey: "any" | "space";
  hideWhileRunning: boolean;
  splitMode: boolean;
  timerFontRem: number;
  showScrambleImage: boolean;
  trainingMode: TrainingMode;
  /** colour you keep on the bottom while solving; turns every algorithm / case view */
  bottomColor: "white" | "yellow";
  currentSessionId: string | null;
  keys: Record<Action, string>;
}

export const DEFAULT_SETTINGS: Settings = {
  inspection: true,
  inspectionAlerts: true,
  inspectionSound: false,
  holdToStartMs: 300,
  precision: 2,
  stopKey: "any",
  hideWhileRunning: false,
  splitMode: false,
  timerFontRem: 9,
  showScrambleImage: true,
  trainingMode: "333",
  bottomColor: "white",
  currentSessionId: null,
  keys: DEFAULT_KEYS,
};

interface Store extends Settings {
  set: (patch: Partial<Settings>) => void;
  setKey: (a: Action, combo: string) => void;
  reset: () => void;
}

export const useSettings = create<Store>()(
  persist(
    (set) => ({
      ...DEFAULT_SETTINGS,
      set: (patch) => set(patch),
      setKey: (a, combo) => set((s) => ({ keys: { ...s.keys, [a]: combo } })),
      reset: () => set({ ...DEFAULT_SETTINGS, keys: DEFAULT_KEYS }),
    }),
    { name: "c3lab.settings", version: 1, merge: (p, c) => ({ ...c, ...(p as object), keys: { ...DEFAULT_KEYS, ...((p as Partial<Settings>)?.keys ?? {}) } }) },
  ),
);

/** Combo string for a keyboard event, matching the DEFAULT_KEYS format. */
export function comboOf(e: Pick<KeyboardEvent, "code" | "ctrlKey" | "metaKey" | "altKey" | "shiftKey">): string {
  const mods = [(e.ctrlKey || e.metaKey) && "Ctrl", e.altKey && "Alt", e.shiftKey && "Shift"].filter(Boolean);
  return [...mods, e.code].join("+");
}

export function prettyCombo(c: string): string {
  return c.replace(/Key([A-Z])/g, "$1").replace(/Digit(\d)/g, "$1").replace("Escape", "Esc");
}
