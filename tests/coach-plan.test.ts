import { describe, expect, it } from "vitest";
import { buildPlan, MIN_ITEM_MINUTES, planMinutes, type PlanInputs } from "@/engines/coach-engine/plan";
import { crossStats, dayKey, stageShares, weakCases } from "@/engines/coach-engine/analytics";

const base: PlanInputs = {
  rank: 1, dueReviews: 0, recallAccuracy: null, stageShares: null, cross: null, weak: [], newToday: 0, solveCount: 0,
  nextCases: [{ id: "2oll-dot", name: "Dot", setId: "2lk-oll" }, { id: "2pll-ua", name: "Ua", setId: "2lk-pll" }],
};

describe("buildPlan", () => {
  it("beginner's-method solvers get first-two-layers practice, not CFOP F2L, and new cases open in study mode", () => {
    const p = buildPlan({ ...base, beginner: true, nextCases: [{ id: "lbl-corner-right", name: "Corner", setId: "lbl" }] }, 35);
    const f2l = p.find((i) => i.kind === "f2l")!;
    expect(f2l.title).toBe("First two layers practice");
    expect(f2l.reason).not.toMatch(/pair/i);
    expect(p.find((i) => i.kind === "learn-new")!.link).toBe("/training?study=lbl-corner-right");
  });

  it("with zero data gives the rank-1 starter plan that fits the budget", () => {
    const p = buildPlan(base, 35);
    expect(p.map((i) => i.kind)).toEqual(["f2l", "cross", "learn-new", "learn-new", "timed-solves"]);
    expect(planMinutes(p)).toBe(35);
    expect(p.every((i) => i.minutes >= MIN_ITEM_MINUTES)).toBe(true);
  });

  it("timed solves are at least 25% of the session", () => {
    for (const b of [10, 20, 35, 60, 90]) {
      const p = buildPlan(base, b);
      expect(p.find((i) => i.kind === "timed-solves")!.minutes).toBeGreaterThanOrEqual(Math.ceil(b * 0.25));
      expect(planMinutes(p)).toBeLessThanOrEqual(b);
    }
  });

  it("always includes due reviews, capped at 30% of the time", () => {
    const p = buildPlan({ ...base, dueReviews: 200 }, 40);
    const r = p.find((i) => i.kind === "review")!;
    expect(p[0].kind).toBe("review");
    expect(r.minutes).toBeLessThanOrEqual(Math.floor(40 * 0.3));
    expect(r.minutes).toBeGreaterThanOrEqual(MIN_ITEM_MINUTES);
  });

  it("gives F2L the largest non-anchor block when splits show F2L > 60%", () => {
    const p = buildPlan({ ...base, stageShares: { cross: 0.08, f2l: 0.65, oll: 0.14, pll: 0.13, n: 10 } }, 40);
    const flex = p.filter((i) => !i.anchor);
    const f2l = flex.find((i) => i.kind === "f2l")!;
    expect(Math.max(...flex.map((i) => i.minutes))).toBe(f2l.minutes);
    expect(f2l.reason).toMatch(/65%/);
  });

  it("re-flows minutes on a budget change without reordering", () => {
    const a = buildPlan({ ...base, dueReviews: 30 }, 30).map((i) => i.id);
    const b = buildPlan({ ...base, dueReviews: 30 }, 60).map((i) => i.id);
    const common = a.filter((id) => b.includes(id));
    expect(b.filter((id) => common.includes(id))).toEqual(common);
    expect(a[0]).toBe("review");
    expect(a[a.length - 1]).toBe("timed-solves");
  });

  it("is deterministic", () => {
    expect(buildPlan(base, 35)).toEqual(buildPlan(base, 35));
  });

  it("limits new learning to 2 a day and skips it when recall is weak or reviews are heavy", () => {
    expect(buildPlan({ ...base, newToday: 1 }, 35).filter((i) => i.kind === "learn-new")).toHaveLength(1);
    expect(buildPlan({ ...base, newToday: 2 }, 35).filter((i) => i.kind === "learn-new")).toHaveLength(0);
    expect(buildPlan({ ...base, recallAccuracy: 0.6 }, 35).filter((i) => i.kind === "learn-new")).toHaveLength(0);
    expect(buildPlan({ ...base, dueReviews: 100 }, 60).filter((i) => i.kind === "learn-new")).toHaveLength(0);
  });

  it("adds drills for weak cases with the reason", () => {
    const weak = [{ caseId: "pll-gc", name: "Gc", attempts: 6, failureRate: 0.3, avgRecognitionMs: 3400, focus: "recognition" as const, score: 0.6, reason: "Gc recognition averaged 3.4 s (target 1.5 s)" }];
    const p = buildPlan({ ...base, weak }, 40);
    const d = p.find((i) => i.kind === "recognition-drill")!;
    expect(d.target).toEqual(["pll-gc"]);
    expect(d.reason).toContain("3.4 s");
  });

  it("never exceeds the budget and keeps every item at the minimum", () => {
    const weak = ["a", "b", "c"].map((id, i) => ({ caseId: id, name: id, attempts: 5, failureRate: 0.5, avgRecognitionMs: null, focus: (["recognition", "execution", "recall"] as const)[i], score: 1, reason: "x" }));
    for (const b of [10, 15, 25, 45, 90]) {
      const p = buildPlan({ ...base, dueReviews: 20, weak }, b);
      expect(planMinutes(p)).toBeLessThanOrEqual(b);
      expect(p.every((i) => i.minutes >= MIN_ITEM_MINUTES)).toBe(true);
    }
  });
});

describe("analytics", () => {
  it("stageShares averages shares over fully split solves only", () => {
    const s = stageShares([
      { timeMs: 40000, penalty: "none", splits: { cross: 4000, f2l: 20000, oll: 8000, pll: 8000 } } as never,
      { timeMs: 30000, penalty: "none" } as never,
    ]);
    expect(s!.n).toBe(1);
    expect(s!.f2l).toBeCloseTo(0.5);
    expect(stageShares([{ timeMs: 1, penalty: "none" } as never])).toBeNull();
  });

  it("weakCases ranks by failure rate and recency and names the focus", () => {
    const now = 10 * 86_400_000;
    const logs = [
      ...[1, 1, 3, 1].map((g, i) => ({ caseId: "x", skill: "recall" as const, grade: g, createdAt: now - i * 1000 })),
      ...[3, 3, 3, 4].map((g, i) => ({ caseId: "y", skill: "recall" as const, grade: g, createdAt: now - i * 1000 })),
      ...[3, 3, 3].map((g, i) => ({ caseId: "z", skill: "recognition" as const, grade: g, ms: 5000, createdAt: now - i * 1000 })),
    ];
    const w = weakCases(logs, (id) => id.toUpperCase(), now);
    expect(w.map((c) => c.caseId)).toEqual(["x", "z"]);
    expect(w[1].focus).toBe("recognition");
    expect(w[1].reason).toMatch(/5\.0 s/);
  });

  it("crossStats summarises solved attempts", () => {
    const s = crossStats([
      { solved: true, length: 6, optimal: 6, ms: 1000, createdAt: 1 },
      { solved: true, length: 9, optimal: 7, ms: 3000, createdAt: 2 },
      { solved: false, length: 0, optimal: 5, ms: 0, createdAt: 3 },
    ])!;
    expect(s.attempts).toBe(3);
    expect(s.avgExtraMoves).toBe(1);
    expect(s.optimalRate).toBe(0.5);
    expect(crossStats([])).toBeNull();
  });

  it("dayKey uses the local calendar day", () => {
    expect(dayKey(new Date(2026, 11, 5, 23, 59).getTime())).toBe("2026-12-05");
  });
});
