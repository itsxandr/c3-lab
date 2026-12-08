/**
 * Today's Training Plan: pure, rule-based and transparent (docs/specs/todays-training-plan.md).
 * Same inputs and budget always give the same plan; changing the budget re-flows minutes without
 * reordering the anchors (due reviews first, timed solves last).
 */
import type { CrossStats, StageShares, WeakCase } from "./analytics";

export type PlanKind = "cross" | "f2l" | "review" | "learn-new" | "recognition-drill" | "execution-drill" | "timed-solves" | "review-mistakes";

export interface PlanItem {
  id: string;
  kind: PlanKind;
  title: string;
  reason: string;
  minutes: number;
  target: string[];
  link: string;
  weight: number;
  anchor: boolean;
}

export interface PlanInputs {
  rank: number;
  /** FSRS cards due now (all skills). */
  dueReviews: number;
  /** recall accuracy on learning cases (0..1) or null when unknown */
  recallAccuracy: number | null;
  stageShares: StageShares | null;
  cross: CrossStats | null;
  weak: WeakCase[];
  /** next unlearned cases in curriculum order */
  nextCases: { id: string; name: string; setId: string }[];
  /** new algorithms started today */
  newToday: number;
  /** total solves recorded so far */
  solveCount: number;
  /** solves the first two layers with the beginner's method (layer by layer), not CFOP F2L */
  beginner?: boolean;
}

export const EXPECTED_SHARES = { cross: 0.1, f2l: 0.5, oll: 0.15, pll: 0.15 };
export const MIN_ITEM_MINUTES = 3;
export const MAX_NEW_PER_DAY = 2;

/** Default weights by rank when no split data exists (rank 1: cross 15, F2L 35, 2-look 25, solves 25). */
const RANK_WEIGHTS: Record<number, { cross: number; f2l: number; ll: number }> = {
  1: { cross: 15, f2l: 35, ll: 25 },
  2: { cross: 10, f2l: 45, ll: 20 },
  3: { cross: 8, f2l: 35, ll: 32 },
  4: { cross: 6, f2l: 30, ll: 39 },
  5: { cross: 6, f2l: 30, ll: 39 },
};

export function buildPlan(inp: PlanInputs, budget: number): PlanItem[] {
  budget = Math.max(10, Math.min(90, Math.round(budget)));
  const rw = RANK_WEIGHTS[Math.min(5, Math.max(1, inp.rank))];
  const items: PlanItem[] = [];

  // --- anchors ---
  const solveMin = Math.max(MIN_ITEM_MINUTES, Math.ceil(budget * 0.25));
  const reviewCap = Math.floor(budget * 0.3);
  const reviewMin = inp.dueReviews > 0 ? Math.max(MIN_ITEM_MINUTES, Math.min(reviewCap, Math.ceil(inp.dueReviews * 0.4))) : 0;

  if (inp.dueReviews > 0) {
    items.push({
      id: "review", kind: "review", title: `Review ${inp.dueReviews} due card${inp.dueReviews === 1 ? "" : "s"}`,
      reason: `${inp.dueReviews} FSRS review${inp.dueReviews === 1 ? " is" : "s are"} due. Reviewing on time is what makes them stick.`,
      minutes: reviewMin, target: [], link: "/training", weight: 100, anchor: true,
    });
  }

  // --- stage weights ---
  const sh = inp.stageShares;
  const over = (k: "cross" | "f2l" | "oll" | "pll") => (sh ? Math.max(0, sh[k] - EXPECTED_SHARES[k]) : 0);
  const wCross = sh ? 10 + over("cross") * 100 : rw.cross;
  const wF2l = sh ? 30 + over("f2l") * 100 : rw.f2l;
  const wLL = sh ? 10 + (over("oll") + over("pll")) * 100 : rw.ll;

  const crossReason = inp.cross && inp.cross.attempts >= 3
    ? `Your solved crosses average ${inp.cross.avgMoves.toFixed(1)} moves (${inp.cross.avgExtraMoves.toFixed(1)} over optimal).`
    : sh && sh.cross > EXPECTED_SHARES.cross + 0.03
      ? `Cross takes ${(sh.cross * 100).toFixed(0)}% of your solve (about ${(EXPECTED_SHARES.cross * 100).toFixed(0)}% is normal). Plan it fully in inspection.`
      : "Plan all four cross edges in inspection before turning.";
  items.push({ id: "cross", kind: "cross", title: "Cross practice", reason: crossReason, minutes: 0, target: [], link: "/learn/cross-lab", weight: wCross, anchor: false });

  const f2lName = inp.beginner ? "First two layers" : "F2L";
  const f2lReason = sh && sh.f2l > EXPECTED_SHARES.f2l + 0.05
    ? `${f2lName} takes ${(sh.f2l * 100).toFixed(0)}% of your solve time, the biggest block to cut.`
    : inp.beginner
      ? "Beginner's method: bottom corners, then middle-layer edges. Study the cases, then drill them."
      : "Pair and insert corner-edge pairs without rotations.";
  items.push({ id: "f2l", kind: "f2l", title: `${f2lName} practice`, reason: f2lReason, minutes: 0, target: [], link: "/training", weight: wF2l, anchor: false });

  // --- weak-case drills ---
  const recogWeak = inp.weak.filter((w) => w.focus === "recognition");
  const execWeak = inp.weak.filter((w) => w.focus !== "recognition");
  if (recogWeak.length) {
    items.push({ id: "recognition-drill", kind: "recognition-drill", title: `Recognition drill: ${recogWeak.map((w) => w.name).join(", ")}`, reason: recogWeak[0].reason, minutes: 0, target: recogWeak.map((w) => w.caseId), link: "/training", weight: 25, anchor: false });
  }
  if (execWeak.length) {
    const kind = execWeak[0].focus === "execution" ? "execution-drill" : "review-mistakes";
    items.push({ id: kind, kind, title: `${kind === "execution-drill" ? "Execution drill" : "Review mistakes"}: ${execWeak.map((w) => w.name).join(", ")}`, reason: execWeak[0].reason, minutes: 0, target: execWeak.map((w) => w.caseId), link: "/training", weight: 25, anchor: false });
  }

  // --- new learning ---
  const reviewLoadLow = reviewMin < 10;
  const recallOk = inp.recallAccuracy === null || inp.recallAccuracy >= 0.8;
  const allowNew = Math.max(0, MAX_NEW_PER_DAY - inp.newToday);
  if (allowNew > 0 && reviewLoadLow && recallOk) {
    for (const c of inp.nextCases.slice(0, allowNew)) {
      items.push({ id: `learn-${c.id}`, kind: "learn-new", title: `Learn: ${c.name}`, reason: "Next case in your curriculum. Study it (3D demo, move by move), then it joins your quizzes.", minutes: 0, target: [c.id], link: `/training?study=${c.id}`, weight: Math.max(8, wLL / Math.max(1, Math.min(allowNew, inp.nextCases.length))), anchor: false });
    }
  }

  items.push({ id: "timed-solves", kind: "timed-solves", title: "Timed solves", reason: "Apply it under time. Solves are always at least a quarter of the session.", minutes: solveMin, target: [], link: "/timer", weight: 100, anchor: true });

  // --- allocate minutes ---
  const flex = items.filter((i) => !i.anchor);
  const pool = budget - solveMin - reviewMin;
  // drop lowest-weight flex items until every remaining one can get the minimum
  flex.sort((a, b) => b.weight - a.weight);
  while (flex.length && Math.floor(pool / flex.length) < MIN_ITEM_MINUTES) flex.pop();
  const keep = new Set(flex.map((f) => f.id));
  const total = flex.reduce((s, f) => s + f.weight, 0) || 1;
  let used = 0;
  for (const f of flex) {
    f.minutes = Math.max(MIN_ITEM_MINUTES, Math.floor((pool * f.weight) / total));
    used += f.minutes;
  }
  // hand leftover minutes to the heaviest items, one at a time
  for (let i = 0; used < pool && flex.length; i = (i + 1) % flex.length) {
    flex[i].minutes++;
    used++;
  }
  // If still over (min-minute floors), trim from the lightest
  for (let i = flex.length - 1; used > pool && i >= 0; i--) {
    while (flex[i].minutes > MIN_ITEM_MINUTES && used > pool) { flex[i].minutes--; used--; }
  }

  // stable order: review, then flex items by weight (ties by id), solves last
  const ordered = [
    ...items.filter((i) => i.kind === "review"),
    ...[...items.filter((i) => !i.anchor && keep.has(i.id))].sort((a, b) => b.weight - a.weight || a.id.localeCompare(b.id)),
    ...items.filter((i) => i.kind === "timed-solves"),
  ];
  return ordered;
}

/** True when an item completion may earn XP (a real drill, not a skipped one). */
export const planMinutes = (plan: PlanItem[]) => plan.reduce((s, i) => s + i.minutes, 0);
