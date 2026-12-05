/** Road to Sub-20 milestones and rank assessment (soft gates, performance-based). */
import { bestAverage, effectiveMs, type SolveLike } from "@/engines/timer-engine";
import type { CrossStats } from "./analytics";

export const MILESTONES = [
  { ms: 60000, label: "Sub-60", focus: "Solid cross and consistent beginner-method flow." },
  { ms: 50000, label: "Sub-50", focus: "Plan the cross in inspection, pair F2L without long pauses." },
  { ms: 45000, label: "Sub-45", focus: "Intuitive F2L with fewer rotations; 2-look OLL and PLL." },
  { ms: 40000, label: "Sub-40", focus: "Look ahead during F2L and keep turning between pairs." },
  { ms: 35000, label: "Sub-35", focus: "Full PLL and recognition under a second." },
  { ms: 30000, label: "Sub-30", focus: "Efficient F2L cases, begin full OLL." },
  { ms: 25000, label: "Sub-25", focus: "Lookahead, fingertricks and fewer pauses between steps." },
  { ms: 20000, label: "Sub-20", focus: "Full OLL/PLL, optimal crosses and smooth transitions." },
] as const;

export interface RoadStep { label: string; ms: number; focus: string; reached: boolean; current: boolean }

const fmtGoal = (ms: number) => `Sub-${+(ms / 1000).toFixed(1)}`;

/**
 * Milestones on the way to the goal, reached by best Ao12 (best single with fewer than 12 solves).
 * With no solves yet, the self-reported starting average (`baselineMs`) places the user.
 * Percent runs from the starting point (baseline, default 60 s) to the goal.
 */
export function roadToSub20(
  solves: SolveLike[],
  opts: { goalMs?: number; baselineMs?: number | null } = {},
): { steps: RoadStep[]; basis: "ao12" | "single" | "profile" | "none"; best: number | null; percent: number; goalMs: number } {
  const goalMs = opts.goalMs ?? 20000;
  const valid = solves.filter((s) => Number.isFinite(effectiveMs(s)));
  const ao12 = solves.length >= 12 ? bestAverage(solves, 12) : null;
  const single = valid.length ? Math.min(...valid.map(effectiveMs)) : null;
  const basis = ao12 !== null && Number.isFinite(ao12) ? "ao12" : single !== null ? "single" : opts.baselineMs ? "profile" : "none";
  const best = basis === "ao12" ? ao12 : basis === "single" ? single : basis === "profile" ? opts.baselineMs! : null;
  const ladder: { label: string; ms: number; focus: string }[] = MILESTONES.filter((m) => m.ms > goalMs).map((m) => ({ label: m.label as string, ms: m.ms as number, focus: m.focus as string }));
  const nearest = [...MILESTONES].sort((a, b) => Math.abs(a.ms - goalMs) - Math.abs(b.ms - goalMs))[0];
  ladder.push({ label: fmtGoal(goalMs), ms: goalMs, focus: goalMs >= 20000 ? nearest.focus : "Your goal: full lookahead, fast recognition and few pauses." });
  const steps = ladder.map((m) => ({ ...m, reached: best !== null && best < m.ms, current: false }));
  const firstOpen = steps.findIndex((s) => !s.reached);
  if (firstOpen >= 0) steps[firstOpen].current = true;
  const start = Math.max(opts.baselineMs ?? 60000, goalMs + 1);
  const percent = best === null ? 0 : Math.max(0, Math.min(100, Math.round(((start - best) / (start - goalMs)) * 100)));
  return { steps, basis, best, percent, goalMs };
}

export const RANK_NAMES = ["", "CFOP Foundations", "F2L Development", "Two-Look Last Layer", "Full OLL / PLL", "Advanced"];

export interface RankInputs {
  bestAo12: number | null;
  cross: CrossStats | null;
  lessonsDone: string[];
  /** number of cases at or above "memorized" per set id */
  memorized: Record<string, number>;
  /** onboarding said the user already plans the cross well; counts when there are no Cross Lab attempts */
  assumedCrossOk?: boolean;
}

export interface Requirement { label: string; ok: boolean; detail: string }

const sec = (ms: number | null) => (ms === null ? "n/a" : `${(ms / 1000).toFixed(1)} s`);

/** Requirements to move from `rank` to `rank + 1`. */
export function requirementsFor(rank: number, i: RankInputs): Requirement[] {
  const ao = (limit: number): Requirement => ({ label: `Best Ao12 under ${limit / 1000} s`, ok: i.bestAo12 !== null && i.bestAo12 < limit, detail: sec(i.bestAo12) });
  // lesson ids look like "cross-1-edges"; requirements name the numbered prefix ("cross-1")
  const done = (prefix: string) => i.lessonsDone.some((id) => id === prefix || id.startsWith(`${prefix}-`));
  const has = (ids: string[]) => ids.every(done);
  switch (rank) {
    case 1:
      return [
        ao(50000),
        { label: "Cross averages 8 moves or fewer (5+ Cross Lab attempts)", ok: (!!i.cross && i.cross.attempts >= 5 && i.cross.avgMoves > 0 && i.cross.avgMoves <= 8) || (!i.cross && !!i.assumedCrossOk), detail: i.cross ? `${i.cross.avgMoves.toFixed(1)} moves over ${i.cross.attempts} attempts` : i.assumedCrossOk ? "from your onboarding answers" : "no attempts yet" },
        { label: "Cross lessons completed", ok: has(["cross-1", "cross-2", "cross-3", "cross-4", "cross-5"]), detail: `${["cross-1", "cross-2", "cross-3", "cross-4", "cross-5"].filter(done).length}/5` },
      ];
    case 2:
      return [ao(40000), { label: "F2L lessons completed", ok: has(["f2l-1", "f2l-2"]), detail: `${["f2l-1", "f2l-2"].filter(done).length}/2` }];
    case 3: {
      const n = (i.memorized["2lk-oll"] ?? 0) + (i.memorized["2lk-pll"] ?? 0);
      return [ao(32000), { label: "All 16 two-look algorithms memorized", ok: n >= 16, detail: `${n}/16` }];
    }
    case 4: {
      const pll = i.memorized["pll"] ?? 0;
      const oll = i.memorized["oll"] ?? 0;
      return [ao(25000), { label: "15+ PLLs memorized", ok: pll >= 15, detail: `${pll}/21` }, { label: "25+ OLLs memorized", ok: oll >= 25, detail: `${oll}/57` }];
    }
    default:
      return [];
  }
}

/** Soft gates: rank is 1 plus the number of consecutive transitions whose requirements are all met. */
export function evaluateRank(i: RankInputs): { rank: number; name: string; next: { rank: number; name: string; requirements: Requirement[] } | null } {
  let rank = 1;
  while (rank < 5 && requirementsFor(rank, i).every((r) => r.ok)) rank++;
  return {
    rank,
    name: RANK_NAMES[rank],
    next: rank < 5 ? { rank: rank + 1, name: RANK_NAMES[rank + 1], requirements: requirementsFor(rank, i) } : null,
  };
}
