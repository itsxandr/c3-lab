/** Onboarding profile: what the user says and what they proved, turned into starting state. */

export const GOAL_PRESETS = [
  { label: "Sub-45", ms: 45000 },
  { label: "Sub-30", ms: 30000 },
  { label: "Sub-20", ms: 20000 },
  { label: "Sub-15", ms: 15000 },
  { label: "Sub-10", ms: 10000 },
];

/** Average-time buckets; `ms` is a representative midpoint used until real solves exist. */
export const LEVEL_BUCKETS = [
  { label: "Over 90 s", ms: 100000 },
  { label: "60–90 s", ms: 75000 },
  { label: "45–60 s", ms: 52000 },
  { label: "35–45 s", ms: 40000 },
  { label: "30–35 s", ms: 32000 },
  { label: "25–30 s", ms: 27000 },
  { label: "20–25 s", ms: 22000 },
  { label: "Under 20 s", ms: 18000 },
];

export type CrossLevel = "none" | "basic" | "inspection";
export type F2lLevel = "layer-by-layer" | "basic" | "intuitive" | "fast";

export const CROSS_OPTIONS: { id: CrossLevel; label: string; hint: string }[] = [
  { id: "none", label: "I'm still learning the cross", hint: "I often need to look while solving it." },
  { id: "basic", label: "I solve it reliably", hint: "I plan part of it, then look as I go." },
  { id: "inspection", label: "I plan all four edges in inspection", hint: "No pauses once the timer starts." },
];

export const F2L_OPTIONS: { id: F2lLevel; label: string; hint: string }[] = [
  { id: "layer-by-layer", label: "Beginner's method (layer by layer)", hint: "Bottom corners first, then the middle-layer edges. Training stays on these steps." },
  { id: "basic", label: "Learning CFOP F2L", hint: "I pair and insert, but slowly or with a few cases." },
  { id: "intuitive", label: "Intuitive F2L", hint: "I solve most pairs without an algorithm." },
  { id: "fast", label: "Fast F2L with lookahead", hint: "Few pauses, mostly efficient inserts." },
];

export interface Profile {
  id: "me";
  completedAt: number;
  startAvgMs: number | null;
  goalMs: number;
  cross: CrossLevel;
  f2l: F2lLevel;
  dailyMinutes: number;
  /** cases the user said they know */
  claimed: string[];
  /** cases proved by typing a correct algorithm in the test */
  proved: string[];
  /** algorithm sets outside the user's method that they chose to train anyway (e.g. CFOP F2L) */
  optIn?: string[];
  updatedAt: number;
}

export const DEFAULT_GOAL_MS = 20000;

/** Lessons whose material the user says they already have (counted for rank gates, not for XP). */
export function assumedLessons(p: Pick<Profile, "cross" | "f2l"> | null | undefined): string[] {
  if (!p) return [];
  const out: string[] = [];
  if (p.cross === "basic") out.push("cross-1", "cross-2", "cross-3");
  if (p.cross === "inspection") out.push("cross-1", "cross-2", "cross-3", "cross-4", "cross-5");
  if (p.f2l === "basic") out.push("f2l-1");
  if (p.f2l === "intuitive" || p.f2l === "fast") out.push("f2l-1", "f2l-2");
  return out;
}

export interface ClaimResult { caseId: string; ok: boolean }

/**
 * Turn "I know these" plus a short typed test into starting statuses.
 * - No test taken: nothing is trusted, claims start as "learning".
 * - Test pass rate >= 80%: all claims are accepted as memorized, except tested cases that failed.
 * - Lower pass rate: only the cases actually proved are memorized; the rest start as learning.
 */
export function resolveClaims(claimed: string[], tested: ClaimResult[]): { memorized: string[]; learning: string[]; passRate: number | null; trusted: boolean } {
  const failed = new Set(tested.filter((t) => !t.ok).map((t) => t.caseId));
  const passed = new Set(tested.filter((t) => t.ok).map((t) => t.caseId));
  if (tested.length === 0) return { memorized: [], learning: [...claimed], passRate: null, trusted: false };
  const passRate = passed.size / tested.length;
  const trusted = passRate >= 0.8;
  const memorized = claimed.filter((id) => (trusted ? !failed.has(id) : passed.has(id)));
  const learning = claimed.filter((id) => !memorized.includes(id));
  return { memorized, learning, passRate, trusted };
}

/** Pick cases to test: shuffled, with at most `perSet` from each set so the test spans what was claimed. */
export function pickTestCases(claimed: string[], setOf: (id: string) => string, n = 5, rng: () => number = Math.random, perSet = 2): string[] {
  const shuffled = [...claimed];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  const used: Record<string, number> = {};
  const out: string[] = [];
  for (const id of shuffled) {
    const s = setOf(id);
    if ((used[s] ?? 0) >= perSet) continue;
    used[s] = (used[s] ?? 0) + 1;
    out.push(id);
    if (out.length >= n) break;
  }
  // top up if the per-set cap left us short
  for (const id of shuffled) {
    if (out.length >= n) break;
    if (!out.includes(id)) out.push(id);
  }
  return out;
}
