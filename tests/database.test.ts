import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import {
  createSession,
  CubeLabDB,
  deleteSession,
  ensureDefaultSession,
  exportSessions,
  importSessions,
  moveSolves,
  newId,
  renameSession,
  sessionSolves,
} from "@/lib/database";
import { newCard, review, Rating } from "@/engines/retention-engine";
import { parseImport, toC3Json } from "@/engines/timer-engine";

const fresh = () => new CubeLabDB("test-" + newId());
const solve = (sessionId: string, t: number, createdAt: number) => ({
  id: newId(),
  sessionId,
  timeMs: t,
  penalty: "none" as const,
  scramble: "R U R'",
  scrambleSource: "cubing.js" as const,
  inputDevice: "keyboard" as const,
  createdAt,
  updatedAt: createdAt,
});

describe("local database", () => {
  it("persists solves and review cards", async () => {
    const d = fresh();
    const s = await ensureDefaultSession(d);
    await d.solves.add(solve(s.id, 42310, 1));
    expect((await sessionSolves(s.id, d)).length).toBe(1);
    const { card } = review(newCard(), Rating.Good);
    await d.reviewCards.add({ id: "pll-t:recall", caseId: "pll-t", skill: "recall", card, updatedAt: 1 });
    expect((await d.reviewCards.get("pll-t:recall"))?.card.reps).toBe(1);
  });

  it("session create / rename / move / delete", async () => {
    const d = fresh();
    const a = await ensureDefaultSession(d);
    const b = await createSession("OH", d);
    const s1 = solve(a.id, 1000, 1);
    const s2 = solve(a.id, 2000, 2);
    await d.solves.bulkAdd([s1, s2]);
    await moveSolves([s2.id], b.id, d);
    expect((await sessionSolves(a.id, d)).map((s) => s.timeMs)).toEqual([1000]);
    expect((await sessionSolves(b.id, d)).map((s) => s.timeMs)).toEqual([2000]);
    await renameSession(b.id, "  One-handed ", d);
    expect((await d.sessions.get(b.id))?.name).toBe("One-handed");
    await deleteSession(b.id, d);
    expect(await d.sessions.count()).toBe(1);
    expect(await d.solves.count()).toBe(1);
    await expect(deleteSession(a.id, d)).rejects.toThrow(/only session/);
  });

  it("export → import round-trip creates new sessions with identical solves", async () => {
    const d = fresh();
    const a = await ensureDefaultSession(d);
    await d.solves.bulkAdd([solve(a.id, 41000, 10), { ...solve(a.id, 39000, 20), penalty: "+2" as const, comment: "pb?" }]);
    const json = toC3Json(await exportSessions(undefined, d));
    const d2 = fresh();
    const n = await importSessions(parseImport(json).sessions, d2);
    expect(n).toBe(2);
    const [s] = await d2.sessions.toArray();
    const solves = await sessionSolves(s.id, d2);
    expect(solves.map((x) => [x.timeMs, x.penalty, x.comment])).toEqual([
      [41000, "none", undefined],
      [39000, "+2", "pb?"],
    ]);
  });
});

describe("training storage", () => {
  it("records reviews per skill and derives status", async () => {
    const { setLearning, learningCaseIds, recordReview } = await import("@/lib/database");
    const { Rating } = await import("@/engines/retention-engine");
    const d = fresh();
    await setLearning(["pll-t", "pll-ua"], true, d);
    expect((await learningCaseIds(d)).sort()).toEqual(["pll-t", "pll-ua"]);
    await recordReview({ caseId: "pll-t", skill: "recall", grade: Rating.Good, ms: 8000 }, d);
    await recordReview({ caseId: "pll-t", skill: "recognition", grade: Rating.Easy, ms: 900 }, d);
    expect(await d.reviewCards.count()).toBe(2);
    expect(await d.reviewLogs.count()).toBe(2);
    expect((await d.userAlgorithms.get("pll-t"))?.status).toBe("recognized");
    await setLearning(["pll-ua"], false, d);
    expect(await learningCaseIds(d)).toEqual(["pll-t"]);
  });
});
