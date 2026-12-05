/** Pure analytics over stored data: stage shares, weak cases, cross efficiency. */
import { effectiveMs, type SolveLike } from "@/engines/timer-engine";

export interface StageShares { cross: number; f2l: number; oll: number; pll: number; n: number }

/** Average share of solve time per CFOP stage, from solves that have all four manual splits. */
export function stageShares(solves: (SolveLike & { splits?: { cross?: number; f2l?: number; oll?: number; pll?: number } })[]): StageShares | null {
  const acc = { cross: 0, f2l: 0, oll: 0, pll: 0 };
  let n = 0;
  for (const s of solves) {
    const sp = s.splits;
    if (!sp || sp.cross == null || sp.f2l == null || sp.oll == null || sp.pll == null) continue;
    const total = sp.cross + sp.f2l + sp.oll + sp.pll;
    if (total <= 0 || !Number.isFinite(effectiveMs(s))) continue;
    acc.cross += sp.cross / total;
    acc.f2l += sp.f2l / total;
    acc.oll += sp.oll / total;
    acc.pll += sp.pll / total;
    n++;
  }
  if (n === 0) return null;
  return { cross: acc.cross / n, f2l: acc.f2l / n, oll: acc.oll / n, pll: acc.pll / n, n };
}

export interface ReviewLogLike { caseId: string; skill: "recognition" | "recall" | "execution"; grade: number; ms?: number; createdAt: number }

export interface WeakCase {
  caseId: string;
  name: string;
  attempts: number;
  failureRate: number;
  avgRecognitionMs: number | null;
  /** which drill helps most */
  focus: "recognition" | "execution" | "recall";
  score: number;
  reason: string;
}

const DAY = 86_400_000;

/**
 * Cases ranked by failureRate x recency, with slow recognition counted as a partial failure.
 * `grade` is the FSRS rating (1 = Again). Needs >= 3 attempts to avoid noise.
 */
export function weakCases(logs: ReviewLogLike[], nameOf: (id: string) => string, now: number, opts: { slowRecognitionMs?: number; limit?: number } = {}): WeakCase[] {
  const slow = opts.slowRecognitionMs ?? 3000;
  const by = new Map<string, ReviewLogLike[]>();
  for (const l of logs) by.set(l.caseId, [...(by.get(l.caseId) ?? []), l]);
  const out: WeakCase[] = [];
  for (const [caseId, ls] of by) {
    if (ls.length < 3) continue;
    const fails = ls.filter((l) => l.grade <= 1).length;
    const recog = ls.filter((l) => l.skill === "recognition" && l.ms != null);
    const avgRecog = recog.length ? recog.reduce((s, l) => s + (l.ms ?? 0), 0) / recog.length : null;
    const slowShare = recog.length ? recog.filter((l) => (l.ms ?? 0) > slow).length / recog.length : 0;
    const failureRate = fails / ls.length;
    const last = Math.max(...ls.map((l) => l.createdAt));
    const recency = 1 / (1 + Math.max(0, now - last) / (7 * DAY));
    const score = (failureRate + 0.5 * slowShare) * recency;
    if (score < 0.15) continue;
    const failsBySkill = (k: ReviewLogLike["skill"]) => ls.filter((l) => l.skill === k && l.grade <= 1).length;
    let focus: WeakCase["focus"] = "recall";
    if (slowShare >= 0.5 && failsBySkill("recognition") >= failsBySkill("execution")) focus = "recognition";
    else if (failsBySkill("execution") > failsBySkill("recall")) focus = "execution";
    const name = nameOf(caseId);
    const reason =
      focus === "recognition" && avgRecog !== null
        ? `${name} recognition averaged ${(avgRecog / 1000).toFixed(1)} s (target ${(slow / 2000).toFixed(1)} s)`
        : `${name}: ${fails} of ${ls.length} reviews failed`;
    out.push({ caseId, name, attempts: ls.length, failureRate, avgRecognitionMs: avgRecog, focus, score, reason });
  }
  return out.sort((a, b) => b.score - a.score).slice(0, opts.limit ?? 3);
}

export interface CrossAttemptLike { solved: boolean; length: number; optimal: number; ms: number; createdAt: number }
export interface CrossStats { attempts: number; solvedRate: number; avgMoves: number; avgExtraMoves: number; optimalRate: number; avgMs: number }

export function crossStats(attempts: CrossAttemptLike[]): CrossStats | null {
  if (attempts.length === 0) return null;
  const solved = attempts.filter((a) => a.solved);
  if (solved.length === 0) return { attempts: attempts.length, solvedRate: 0, avgMoves: 0, avgExtraMoves: 0, optimalRate: 0, avgMs: 0 };
  const mean = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / xs.length;
  return {
    attempts: attempts.length,
    solvedRate: solved.length / attempts.length,
    avgMoves: mean(solved.map((a) => a.length)),
    avgExtraMoves: mean(solved.map((a) => Math.max(0, a.length - a.optimal))),
    optimalRate: solved.filter((a) => a.length <= a.optimal).length / solved.length,
    avgMs: mean(solved.map((a) => a.ms)),
  };
}

/** Local calendar day key, e.g. 2026-12-05. */
export function dayKey(ts: number): string {
  const d = new Date(ts);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
