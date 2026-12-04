/**
 * Timer state machine: pure and framework-free. The UI feeds it press/release events stamped
 * with the monotonic clock (KeyboardEvent.timeStamp / performance.now), never animation frames.
 *
 * Input today: keyboard spacebar or a touch pad. A Bluetooth smart timer can later dispatch
 * the same `TimerInput` events without changing this module.
 */
export type Penalty = "none" | "+2" | "DNF";
export type TimerPhase = "idle" | "inspecting" | "holding" | "ready" | "running" | "stopped";

export type TimerInput = { type: "press"; at: number } | { type: "release"; at: number } | { type: "cancel" };

export interface TimerSettings {
  /** 15 s WCA inspection */
  inspection: boolean;
  /** how long the start key must be held before "ready" (green); 0 = instant */
  holdToStartMs: number;
  /** manual split mode: presses while running mark cross, F2L, OLL; the 4th press stops */
  splitMode: boolean;
}

export const DEFAULT_SETTINGS: TimerSettings = { inspection: true, holdToStartMs: 300, splitMode: false };

/** Number of split presses before the final stop (cross, F2L, OLL → then PLL ends the solve). */
export const SPLIT_COUNT = 3;
export const SPLIT_NAMES = ["cross", "f2l", "oll", "pll"] as const;

export interface TimerState {
  phase: TimerPhase;
  inspectionStart?: number;
  holdStart?: number;
  startedAt?: number;
  stoppedAt?: number;
  /** absolute timestamps of split presses */
  splitMarks: number[];
  inspectionPenalty: Penalty;
}

export const initialTimerState: TimerState = { phase: "idle", inspectionPenalty: "none", splitMarks: [] };

/** WCA 10e / A3d1: 15–17 s inspection → +2, over 17 s → DNF. */
export function inspectionPenalty(elapsedMs: number): Penalty {
  if (elapsedMs > 17000) return "DNF";
  if (elapsedMs > 15000) return "+2";
  return "none";
}

export function reduceTimer(s: TimerState, input: TimerInput, settings: TimerSettings = DEFAULT_SETTINGS): TimerState {
  if (input.type === "cancel") return initialTimerState;
  switch (s.phase) {
    case "idle":
    case "stopped":
      if (input.type !== "press") return s;
      if (settings.inspection) return { ...initialTimerState, phase: "inspecting", inspectionStart: input.at };
      return { ...initialTimerState, phase: settings.holdToStartMs > 0 ? "holding" : "ready", holdStart: input.at };
    case "inspecting":
      if (input.type !== "press") return s;
      return { ...s, phase: settings.holdToStartMs > 0 ? "holding" : "ready", holdStart: input.at };
    case "holding":
    case "ready": {
      if (input.type !== "release") return s;
      const held = input.at - (s.holdStart ?? input.at);
      if (held < settings.holdToStartMs) {
        return { ...s, phase: s.inspectionStart !== undefined ? "inspecting" : "idle", holdStart: undefined };
      }
      const pen = s.inspectionStart !== undefined ? inspectionPenalty(input.at - s.inspectionStart) : "none";
      return { ...s, phase: "running", startedAt: input.at, inspectionPenalty: pen, splitMarks: [] };
    }
    case "running":
      if (input.type !== "press") return s;
      if (settings.splitMode && s.splitMarks.length < SPLIT_COUNT) return { ...s, splitMarks: [...s.splitMarks, input.at] };
      return { ...s, phase: "stopped", stoppedAt: input.at };
  }
}

/** Call on every frame while holding to flip holding → ready (green). Display only. */
export function tickTimer(s: TimerState, now: number, settings: TimerSettings = DEFAULT_SETTINGS): TimerState {
  if (s.phase === "holding" && s.holdStart !== undefined && now - s.holdStart >= settings.holdToStartMs)
    return { ...s, phase: "ready" };
  return s;
}

export function elapsedMs(s: TimerState, now: number): number {
  if (s.startedAt === undefined) return 0;
  return Math.round((s.stoppedAt ?? now) - s.startedAt);
}

/** Stage durations from split marks: { cross, f2l, oll, pll } in ms (only when all marks exist). */
export function splitDurations(s: TimerState): Partial<Record<(typeof SPLIT_NAMES)[number], number>> | undefined {
  if (s.startedAt === undefined || s.stoppedAt === undefined || s.splitMarks.length !== SPLIT_COUNT) return undefined;
  const points = [s.startedAt, ...s.splitMarks, s.stoppedAt];
  const out: Partial<Record<(typeof SPLIT_NAMES)[number], number>> = {};
  SPLIT_NAMES.forEach((n, i) => (out[n] = Math.round(points[i + 1] - points[i])));
  return out;
}

/** Inspection alerts (WCA judges call 8 s and 12 s). Returns the alert crossed between two ticks. */
export function inspectionAlert(prevElapsed: number, elapsed: number): 8 | 12 | null {
  if (prevElapsed < 8000 && elapsed >= 8000) return 8;
  if (prevElapsed < 12000 && elapsed >= 12000) return 12;
  return null;
}
