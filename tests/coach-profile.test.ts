import { describe, expect, it } from "vitest";
import { assumedLessons, pickTestCases, resolveClaims } from "@/engines/coach-engine/profile";
import { evaluateRank, roadToSub20 } from "@/engines/coach-engine/progress";
import { deriveStatus } from "@/engines/training-engine";
import { seedCard } from "@/engines/retention-engine";

describe("claims", () => {
  const claimed = ["a", "b", "c", "d", "e"];
  it("trusts nothing without a test", () => {
    expect(resolveClaims(claimed, [])).toMatchObject({ memorized: [], learning: claimed, trusted: false, passRate: null });
  });
  it("accepts all claims when the test pass rate is >= 80%, except failures", () => {
    const r = resolveClaims(claimed, [{ caseId: "a", ok: true }, { caseId: "b", ok: true }, { caseId: "c", ok: true }, { caseId: "d", ok: true }, { caseId: "e", ok: false }]);
    expect(r.trusted).toBe(true);
    expect(r.memorized).toEqual(["a", "b", "c", "d"]);
    expect(r.learning).toEqual(["e"]);
  });
  it("only proved cases count when the pass rate is low", () => {
    const r = resolveClaims(claimed, [{ caseId: "a", ok: true }, { caseId: "b", ok: false }, { caseId: "c", ok: false }]);
    expect(r.trusted).toBe(false);
    expect(r.memorized).toEqual(["a"]);
    expect(r.learning).toEqual(["b", "c", "d", "e"]);
  });
  it("picks a spread of test cases", () => {
    const claimedIds = ["o1", "o2", "o3", "o4", "p1", "p2", "p3"];
    const set = (id: string) => id[0];
    const picked = pickTestCases(claimedIds, set, 4, () => 0.3, 2);
    expect(picked).toHaveLength(4);
    expect(new Set(picked).size).toBe(4);
    expect(picked.filter((x) => x[0] === "o").length).toBeLessThanOrEqual(2);
    expect(pickTestCases(["x"], set, 5)).toEqual(["x"]);
  });
});

describe("seeded cards", () => {
  it("make a case count as memorized right away and come due later", () => {
    const now = new Date("2026-12-05T12:00:00Z");
    const recall = seedCard(4, now);
    expect(deriveStatus(true, { recall })).toBe("memorized");
    expect(recall.due.getTime()).toBeGreaterThan(now.getTime());
    expect(deriveStatus(true, { recall: seedCard(1, now) })).toBe("learning");
  });
});

describe("goal-aware road and assumptions", () => {
  it("default goal keeps the 8-step sub-20 ladder", () => {
    const r = roadToSub20([]);
    expect(r.steps.map((s) => s.label)).toEqual(["Sub-60", "Sub-50", "Sub-45", "Sub-40", "Sub-35", "Sub-30", "Sub-25", "Sub-20"]);
  });
  it("custom goal ends the ladder at the goal and measures progress from the starting average", () => {
    const r = roadToSub20([], { goalMs: 30000, baselineMs: 52000 });
    expect(r.steps[r.steps.length - 1].label).toBe("Sub-30");
    expect(r.steps.map((s) => s.label)).not.toContain("Sub-25");
    expect(r.basis).toBe("profile");
    expect(r.steps.filter((s) => s.reached).map((s) => s.label)).toEqual(["Sub-60"]);
    const solves = Array.from({ length: 12 }, () => ({ timeMs: 41000, penalty: "none" as const }));
    const after = roadToSub20(solves, { goalMs: 30000, baselineMs: 52000 });
    expect(after.basis).toBe("ao12");
    expect(after.percent).toBe(50); // (52-41)/(52-30)
    expect(roadToSub20([], { goalMs: 9500 }).steps.pop()!.label).toBe("Sub-9.5");
  });
  it("onboarding answers stand in for lessons and cross attempts in the rank gate", () => {
    const lessons = assumedLessons({ cross: "inspection", f2l: "basic" });
    expect(lessons).toContain("cross-5");
    expect(lessons).toContain("f2l-1");
    expect(lessons).not.toContain("f2l-2");
    const rank = evaluateRank({ bestAo12: 45000, cross: null, lessonsDone: lessons, memorized: {}, assumedCrossOk: true });
    expect(rank.rank).toBe(2);
    expect(evaluateRank({ bestAo12: 45000, cross: null, lessonsDone: lessons, memorized: {} }).rank).toBe(1);
  });
});
