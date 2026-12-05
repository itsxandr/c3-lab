import { describe, expect, it } from "vitest";
import { achievements, activeDays, computeXp, dailyQuests, levelFromXp, streaks, XP, type GameInputs } from "@/engines/coach-engine/gamification";
import { evaluateRank, requirementsFor, roadToSub20 } from "@/engines/coach-engine/progress";

const at = (y: number, m: number, d: number) => new Date(y, m - 1, d, 12).getTime();
const empty = (now: number): GameInputs => ({ solves: [], reviews: [], crossAttempts: [], lessons: [], statuses: [], planItemsCompleted: [], bestAo12: null, bestSingle: null, now });
const solve = (t: number, ms = 40000) => ({ id: "x", timeMs: ms, penalty: "none" as const, createdAt: t });

describe("levels and XP", () => {
  it("levels rise at 100, 300, 600 XP", () => {
    expect(levelFromXp(0)).toMatchObject({ level: 1, into: 0, needed: 100 });
    expect(levelFromXp(99).level).toBe(1);
    expect(levelFromXp(100).level).toBe(2);
    expect(levelFromXp(299).level).toBe(2);
    expect(levelFromXp(300).level).toBe(3);
    expect(levelFromXp(600).level).toBe(4);
  });

  it("caps solve XP per day so learning outearns grinding", () => {
    const now = at(2026, 12, 5);
    const g = { ...empty(now), solves: Array.from({ length: 200 }, () => ({ createdAt: now, penalty: "none" })) };
    const x = computeXp(g);
    expect(x.breakdown.solves).toBe(XP.solveDailyCap);
    const r = computeXp({ ...empty(now), reviews: Array.from({ length: 10 }, () => ({ createdAt: now, grade: 3, skill: "recall" })) });
    expect(r.total).toBeGreaterThan(x.total);
  });

  it("awards XP for lessons, cross, status steps and plan items", () => {
    const now = at(2026, 12, 5);
    const x = computeXp({
      ...empty(now),
      lessons: [{ lessonId: "cross-1", completedAt: now }],
      crossAttempts: [{ createdAt: now, solved: true, length: 6, optimal: 6 }, { createdAt: now, solved: false, length: 0, optimal: 6 }],
      statuses: [{ caseId: "a", status: "memorized" }, { caseId: "b", status: "unlearned" }],
      planItemsCompleted: [{ date: "2026-12-05", count: 2 }],
    });
    expect(x.breakdown).toMatchObject({ lessons: XP.lesson, cross: XP.crossSolved + XP.crossOptimalBonus, algorithms: XP.status.recognized + XP.status.memorized, plan: 2 * XP.planItem });
  });
});

describe("streaks and quests", () => {
  it("counts the current streak from today or yesterday and the best run", () => {
    const now = at(2026, 12, 5);
    const days = new Set(["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04"]);
    expect(streaks(days, now)).toEqual({ current: 4, best: 4 });
    days.add("2026-12-05");
    expect(streaks(days, now).current).toBe(5);
    expect(streaks(new Set(["2026-11-01", "2026-11-02", "2026-12-04"]), now)).toEqual({ current: 1, best: 2 });
    expect(streaks(new Set(["2026-11-20"]), now).current).toBe(0);
    expect(streaks(new Set(), now)).toEqual({ current: 0, best: 0 });
  });

  it("activeDays merges every activity source", () => {
    const now = at(2026, 12, 5);
    const g = { ...empty(now), solves: [{ createdAt: at(2026, 12, 1), penalty: "none" }], reviews: [{ createdAt: at(2026, 12, 2), grade: 3, skill: "recall" }], lessons: [{ lessonId: "l", completedAt: at(2026, 12, 3) }] };
    expect([...activeDays(g)].sort()).toEqual(["2026-12-01", "2026-12-02", "2026-12-03"]);
  });

  it("daily quests only count today's activity", () => {
    const now = at(2026, 12, 5);
    const g = { ...empty(now), solves: [...Array(12).fill(0).map(() => ({ createdAt: now, penalty: "none" })), { createdAt: at(2026, 12, 1), penalty: "none" }] };
    const q = dailyQuests(g);
    expect(q[0]).toMatchObject({ progress: 10, target: 10, done: true });
    expect(q[1].done).toBe(false);
  });
});

describe("achievements", () => {
  it("unlocks from data", () => {
    const now = at(2026, 12, 5);
    const a = achievements({ ...empty(now), solves: [{ createdAt: now, penalty: "none" }], bestAo12: 44000, statuses: [{ caseId: "x", status: "mastered" }] });
    const ok = (id: string) => a.find((x) => x.id === id)!.unlocked;
    expect(ok("first-solve")).toBe(true);
    expect(ok("sub-60")).toBe(true);
    expect(ok("sub-45")).toBe(true);
    expect(ok("sub-30")).toBe(false);
    expect(ok("first-mastered")).toBe(true);
    expect(ok("first-review")).toBe(false);
  });
});

describe("road and ranks", () => {
  it("uses best Ao12 once there are 12 solves, otherwise the best single", () => {
    const few = Array.from({ length: 5 }, (_, i) => solve(i, 48000));
    expect(roadToSub20(few).basis).toBe("single");
    expect(roadToSub20(few).steps.filter((s) => s.reached).map((s) => s.label)).toEqual(["Sub-60", "Sub-50"]);
    const many = Array.from({ length: 12 }, (_, i) => solve(i, 38000));
    const r = roadToSub20(many);
    expect(r.basis).toBe("ao12");
    expect(r.steps.find((s) => s.current)!.label).toBe("Sub-35");
    expect(r.percent).toBe(55);
    expect(roadToSub20([]).basis).toBe("none");
  });

  it("evaluates rank by soft gates", () => {
    const base = { bestAo12: null, cross: null, lessonsDone: [] as string[], memorized: {} };
    expect(evaluateRank(base).rank).toBe(1);
    const r1 = { bestAo12: 48000, cross: { attempts: 6, solvedRate: 1, avgMoves: 7.5, avgExtraMoves: 1, optimalRate: 0.4, avgMs: 4000 }, lessonsDone: ["cross-1-edges", "cross-2-orientation", "cross-3-every-position", "cross-4-relative", "cross-5-planning"], memorized: {} };
    expect(evaluateRank(r1).rank).toBe(2);
    expect(requirementsFor(1, { ...r1, bestAo12: 55000 }).some((r) => !r.ok)).toBe(true);
    const r3 = { ...r1, bestAo12: 31000, lessonsDone: [...r1.lessonsDone, "f2l-1-basic", "f2l-2-intuitive"], memorized: { "2lk-oll": 10, "2lk-pll": 6 } };
    expect(evaluateRank(r3).rank).toBe(4);
    expect(evaluateRank(r3).next!.requirements.length).toBe(3);
    expect(evaluateRank({ ...r3, bestAo12: 49000 }).rank).toBe(2);
  });
});
