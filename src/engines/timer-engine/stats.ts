import type { Penalty } from "./machine";

export interface SolveLike {
  timeMs: number;
  penalty: Penalty;
}

/** Effective result in ms, Infinity for DNF. */
export function effectiveMs(s: SolveLike): number {
  if (s.penalty === "DNF") return Infinity;
  return s.timeMs + (s.penalty === "+2" ? 2000 : 0);
}

/** Number of results trimmed from each end for an average of n (WCA ao5: 1; csTimer convention: ceil(5%)). */
export function trimCount(n: number): number {
  if (n < 5) return 0;
  if (n <= 12) return 1;
  return Math.ceil(n * 0.05);
}

/** WCA-style trimmed average of the last n solves. null if not enough solves, Infinity if DNF. */
export function averageOf(solves: SolveLike[], n: number): number | null {
  if (solves.length < n || n < 3) return null;
  return trimmedMean(solves.slice(-n).map(effectiveMs), trimCount(n));
}

/** Mean of 3 (no trimming; any DNF → DNF). */
export function meanOf(solves: SolveLike[], n: number): number | null {
  if (solves.length < n || n < 1) return null;
  return trimmedMean(solves.slice(-n).map(effectiveMs), 0);
}

function trimmedMean(values: number[], trim: number): number {
  const sorted = [...values].sort((a, b) => a - b);
  const kept = sorted.slice(trim, sorted.length - trim);
  if (kept.some((t) => !Number.isFinite(t))) return Infinity;
  return Math.round(kept.reduce((a, b) => a + b, 0) / kept.length);
}

export function bestSingle(solves: SolveLike[]): number | null {
  const v = solves.map(effectiveMs).filter(Number.isFinite);
  return v.length ? Math.min(...v) : null;
}

export function worstSingle(solves: SolveLike[]): number | null {
  const v = solves.map(effectiveMs).filter(Number.isFinite);
  return v.length ? Math.max(...v) : null;
}

/** First index in sorted `arr` whose value is >= v. */
function lowerBound(arr: number[], v: number): number {
  let lo = 0;
  let hi = arr.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (arr[mid] < v) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/**
 * Rolling average series (value per index, null until enough solves). Keeps the window sorted as it slides
 * (one binary-search insert and remove per solve) instead of re-sorting every window, so ao1000 over a few
 * thousand solves stays in the low milliseconds. Same results as trimmedMean on each window.
 */
export function rollingAverage(solves: SolveLike[], n: number, kind: "ao" | "mo" = "ao"): (number | null)[] {
  const vals = solves.map(effectiveMs);
  const trim = kind === "ao" ? trimCount(n) : 0;
  const out: (number | null)[] = new Array(vals.length).fill(null);
  if (n < 1) return out;
  const win: number[] = [];
  for (let i = 0; i < vals.length; i++) {
    win.splice(lowerBound(win, vals[i]), 0, vals[i]);
    if (i >= n) win.splice(lowerBound(win, vals[i - n]), 1);
    if (i + 1 < n) continue;
    const end = win.length - trim;
    if (!Number.isFinite(win[end - 1])) {
      out[i] = Infinity;
      continue;
    }
    let sum = 0;
    for (let j = trim; j < end; j++) sum += win[j];
    out[i] = Math.round(sum / (end - trim));
  }
  return out;
}

export function bestAverage(solves: SolveLike[], n: number, kind: "ao" | "mo" = "ao"): number | null {
  let best: number | null = null;
  for (const a of rollingAverage(solves, n, kind)) if (a !== null && Number.isFinite(a) && (best === null || a < best)) best = a;
  return best;
}

/** Mean and population standard deviation over non-DNF solves. */
export function meanAndSD(solves: SolveLike[]): { mean: number | null; sd: number | null } {
  const v = solves.map(effectiveMs).filter(Number.isFinite);
  if (!v.length) return { mean: null, sd: null };
  const mean = v.reduce((a, b) => a + b, 0) / v.length;
  const sd = Math.sqrt(v.reduce((a, b) => a + (b - mean) ** 2, 0) / v.length);
  return { mean: Math.round(mean), sd: Math.round(sd) };
}

export function dnfRate(solves: SolveLike[]): number {
  return solves.length ? solves.filter((s) => s.penalty === "DNF").length / solves.length : 0;
}

export type RecordKind = "single" | "mo3" | "ao5" | "ao12" | "ao50" | "ao100";
const RECORDS: { kind: RecordKind; n: number; t: "ao" | "mo" }[] = [
  { kind: "single", n: 1, t: "mo" },
  { kind: "mo3", n: 3, t: "mo" },
  { kind: "ao5", n: 5, t: "ao" },
  { kind: "ao12", n: 12, t: "ao" },
  { kind: "ao50", n: 50, t: "ao" },
  { kind: "ao100", n: 100, t: "ao" },
];

/** Which personal bests the latest solve set (compared with all earlier windows). */
export function newRecords(solves: SolveLike[]): RecordKind[] {
  const out: RecordKind[] = [];
  for (const r of RECORDS) {
    if (solves.length < r.n) continue;
    const series = rollingAverage(solves, r.n, r.t);
    const last = series[series.length - 1];
    if (last === null || !Number.isFinite(last)) continue;
    const prev = series.slice(0, -1).filter((x): x is number => x !== null && Number.isFinite(x));
    if (prev.length && last < Math.min(...prev)) out.push(r.kind);
  }
  return out;
}

export interface SessionStats {
  count: number;
  solved: number;
  best: number | null;
  worst: number | null;
  mean: number | null;
  sd: number | null;
  dnfRate: number;
  current: Record<"mo3" | "ao5" | "ao12" | "ao50" | "ao100" | "ao1000", number | null>;
  best_: Record<"mo3" | "ao5" | "ao12" | "ao50" | "ao100" | "ao1000", number | null>;
}

export function sessionStats(solves: SolveLike[]): SessionStats {
  const { mean, sd } = meanAndSD(solves);
  const avgs = { ao5: 5, ao12: 12, ao50: 50, ao100: 100, ao1000: 1000 } as const;
  const current = { mo3: meanOf(solves, 3) } as SessionStats["current"];
  const best_ = { mo3: bestAverage(solves, 3, "mo") } as SessionStats["best_"];
  for (const [k, n] of Object.entries(avgs) as [keyof typeof avgs, number][]) {
    current[k] = averageOf(solves, n);
    best_[k] = bestAverage(solves, n);
  }
  return {
    count: solves.length,
    solved: solves.filter((s) => s.penalty !== "DNF").length,
    best: bestSingle(solves),
    worst: worstSingle(solves),
    mean,
    sd,
    dnfRate: dnfRate(solves),
    current,
    best_,
  };
}

/** Histogram with fixed-width buckets (default 1 s) over non-DNF solves. */
export function histogram(solves: SolveLike[], bucketMs = 1000): { from: number; count: number }[] {
  const v = solves.map(effectiveMs).filter(Number.isFinite);
  if (!v.length) return [];
  const lo = Math.floor(Math.min(...v) / bucketMs);
  const hi = Math.floor(Math.max(...v) / bucketMs);
  const out = Array.from({ length: hi - lo + 1 }, (_, i) => ({ from: (lo + i) * bucketMs, count: 0 }));
  for (const t of v) out[Math.floor(t / bucketMs) - lo].count++;
  return out;
}
