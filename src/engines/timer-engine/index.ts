/**
 * Timer engine: pure, framework-free logic. UI feeds it key events + monotonic timestamps
 * (performance.now()), never animation-frame deltas.
 *
 * Input today: keyboard spacebar. A Bluetooth smart timer (e.g. GAN) can later feed the
 * same `TimerInput` events without changing this module.
 */
export type Penalty = "none" | "+2" | "DNF";

export type TimerPhase = "idle" | "inspecting" | "holding" | "ready" | "running" | "stopped";

export type TimerInput =
  | { type: "press"; at: number }
  | { type: "release"; at: number }
  | { type: "cancel" };

export interface TimerSettings {
  inspection: boolean; // 15 s WCA inspection
  holdToStartMs: number; // how long space must be held before "ready" (green)
}

export const DEFAULT_SETTINGS: TimerSettings = { inspection: true, holdToStartMs: 300 };

export interface TimerState {
  phase: TimerPhase;
  inspectionStart?: number;
  holdStart?: number;
  startedAt?: number;
  stoppedAt?: number;
  inspectionPenalty: Penalty;
}

export const initialTimerState: TimerState = { phase: "idle", inspectionPenalty: "none" };

/** WCA 10e: over 15 s inspection -> +2, over 17 s -> DNF. */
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
      if (input.type === "press") {
        if (settings.inspection) return { ...initialTimerState, phase: "inspecting", inspectionStart: input.at };
        return { ...initialTimerState, phase: "holding", holdStart: input.at };
      }
      return s;
    case "inspecting":
      if (input.type === "press") return { ...s, phase: "holding", holdStart: input.at };
      return s;
    case "holding":
    case "ready": {
      if (input.type !== "release") return s;
      const held = input.at - (s.holdStart ?? input.at);
      if (held < settings.holdToStartMs) {
        // released too early: back to inspection (or idle)
        return { ...s, phase: s.inspectionStart !== undefined ? "inspecting" : "idle", holdStart: undefined };
      }
      const pen = s.inspectionStart !== undefined ? inspectionPenalty(input.at - s.inspectionStart) : "none";
      return { ...s, phase: "running", startedAt: input.at, inspectionPenalty: pen };
    }
    case "running":
      if (input.type === "press") return { ...s, phase: "stopped", stoppedAt: input.at };
      return s;
  }
}

/** Call on every frame/tick while holding to flip holding -> ready (green). */
export function tickTimer(s: TimerState, now: number, settings: TimerSettings = DEFAULT_SETTINGS): TimerState {
  if (s.phase === "holding" && s.holdStart !== undefined && now - s.holdStart >= settings.holdToStartMs)
    return { ...s, phase: "ready" };
  return s;
}

export function elapsedMs(s: TimerState, now: number): number {
  if (s.startedAt === undefined) return 0;
  return Math.round((s.stoppedAt ?? now) - s.startedAt);
}

// ---------- statistics ----------
export interface SolveLike {
  timeMs: number;
  penalty: Penalty;
}

/** Effective result in ms, or Infinity for DNF. */
export function effectiveMs(s: SolveLike): number {
  if (s.penalty === "DNF") return Infinity;
  return s.timeMs + (s.penalty === "+2" ? 2000 : 0);
}

/** WCA-style trimmed average of the last n solves (ao5 trims 1 each side; larger n trims 5%). */
export function averageOf(solves: SolveLike[], n: number): number | null {
  if (solves.length < n) return null;
  const window = solves.slice(-n).map(effectiveMs).sort((a, b) => a - b);
  const trim = n <= 12 ? 1 : Math.ceil(n * 0.05);
  const kept = window.slice(trim, n - trim);
  if (kept.some((t) => !Number.isFinite(t))) return Infinity;
  return Math.round(kept.reduce((a, b) => a + b, 0) / kept.length);
}

export function bestSingle(solves: SolveLike[]): number | null {
  const v = solves.map(effectiveMs).filter(Number.isFinite);
  return v.length ? Math.min(...v) : null;
}

export function bestAverage(solves: SolveLike[], n: number): number | null {
  let best: number | null = null;
  for (let i = n; i <= solves.length; i++) {
    const a = averageOf(solves.slice(0, i), n);
    if (a !== null && Number.isFinite(a) && (best === null || a < best)) best = a;
  }
  return best;
}

export function formatMs(ms: number | null): string {
  if (ms === null) return "—";
  if (!Number.isFinite(ms)) return "DNF";
  const total = ms / 1000;
  const m = Math.floor(total / 60);
  const sec = (total - m * 60).toFixed(2);
  return m ? `${m}:${sec.padStart(5, "0")}` : sec;
}
