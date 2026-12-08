import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { ALL_CASES } from "@/data/algorithms";
import { activeCaseIds, activeSetIds, optionalSetIds, quizzableCaseIds, trackFor } from "@/engines/training-engine/curriculum";
import { buildQueue } from "@/engines/training-engine";
import { describeMove, movesOf, stageLabel } from "@/engines/training-engine/help";
import { CubeLabDB, newId } from "@/lib/database";
import type { Profile } from "@/engines/coach-engine/profile";

const beginner = { f2l: "layer-by-layer" as const };
const cfop = { f2l: "basic" as const };

describe("training follows the onboarding method", () => {
  it("beginner's method trains its own first two layers and the 2-look last layer, never CFOP F2L", () => {
    expect(trackFor(beginner)).toBe("beginner");
    expect(activeSetIds(beginner)).toEqual(["lbl", "2lk-oll", "2lk-pll"]);
    expect(activeSetIds(beginner)).not.toContain("f2l");
    expect(optionalSetIds("beginner")).toContain("f2l");
    expect([...activeCaseIds(beginner)].some((id) => id.startsWith("f2l-"))).toBe(false);
  });

  it("CFOP F2L comes back only when the user opts in", () => {
    expect(activeSetIds({ ...beginner, optIn: ["f2l"] })).toContain("f2l");
  });

  it("CFOP solvers do not get the beginner set unless they add it", () => {
    expect(trackFor(cfop)).toBe("cfop");
    expect(activeSetIds(cfop)).toContain("f2l");
    expect(activeSetIds(cfop)).not.toContain("lbl");
  });

  it("a beginner with F2L cases already marked learning (the old bug) gets none of them quizzed", () => {
    const userAlgs = [
      { caseId: "f2l-25", status: "learning", studiedAt: 1 },
      { caseId: "f2l-29", status: "learning" },
      { caseId: "2oll-sune", status: "learning", studiedAt: 1 },
    ];
    const learning = quizzableCaseIds({ userAlgs, cardCaseIds: ["f2l-29"], active: activeCaseIds(beginner) });
    expect(learning).toEqual(["2oll-sune"]);
    const q = buildQueue({ learning, cards: [], now: 0, newLimit: 50 });
    expect(q.every((i) => !i.caseId.startsWith("f2l-"))).toBe(true);
  });

  it("only studied cases (or ones with review history) are quizzed", () => {
    const userAlgs = [
      { caseId: "lbl-edge-right", status: "learning" }, // never studied
      { caseId: "lbl-edge-left", status: "learning", studiedAt: 5 },
      { caseId: "2pll-ua", status: "memorized" }, // proved in onboarding: has cards
      { caseId: "2pll-h", status: "unlearned", studiedAt: 5 }, // removed from quizzes
    ];
    const learning = quizzableCaseIds({ userAlgs, cardCaseIds: ["2pll-ua"], active: activeCaseIds(beginner) });
    expect(learning.sort()).toEqual(["2pll-ua", "lbl-edge-left"]);
  });
});

describe("study helpers", () => {
  it("describes every move used in the beginner set in words", () => {
    for (const c of ALL_CASES.filter((x) => x.stage === "lbl")) {
      for (const a of c.algs) for (const m of movesOf(a)) expect(describeMove(m), m).not.toBe(m);
    }
    expect(describeMove("R")).toBe("R: turn the right face up, away from you");
    expect(describeMove("R'")).toBe("R': turn the right face down, toward you");
    expect(describeMove("U2")).toBe("U2: turn the top layer twice (half turn)");
    expect(describeMove("r")).toContain("middle layer with it");
  });
  it("labels the beginner stage plainly", () => {
    expect(stageLabel("lbl")).toBe("Beginner");
    expect(stageLabel("2lk-oll")).toBe("2-look OLL");
  });
});

describe("study storage", () => {
  it("marking a case studied puts it in the reviews without lowering progress", async () => {
    const { markStudied, recordReview } = await import("@/lib/database");
    const { Rating } = await import("@/engines/retention-engine");
    const d = new CubeLabDB("test-" + newId());
    await markStudied(["lbl-corner-right"], d);
    const row = await d.userAlgorithms.get("lbl-corner-right");
    expect(row?.status).toBe("learning");
    expect(row?.studiedAt).toBeGreaterThan(0);
    await recordReview({ caseId: "lbl-corner-right", skill: "recognition", grade: Rating.Easy, ms: 900 }, d);
    const before = (await d.userAlgorithms.get("lbl-corner-right"))!.status;
    await markStudied(["lbl-corner-right"], d);
    expect((await d.userAlgorithms.get("lbl-corner-right"))!.status).toBe(before);
  });

  it("opting into a set is stored on the profile", async () => {
    const { setSetOptIn } = await import("@/lib/database");
    const d = new CubeLabDB("test-" + newId());
    const p: Profile = { id: "me", completedAt: 1, updatedAt: 1, startAvgMs: null, goalMs: 20000, cross: "basic", f2l: "layer-by-layer", dailyMinutes: 35, claimed: [], proved: [] };
    await d.profile.put(p);
    await setSetOptIn("f2l", true, d);
    expect((await d.profile.get("me"))!.optIn).toEqual(["f2l"]);
    await setSetOptIn("f2l", false, d);
    expect((await d.profile.get("me"))!.optIn).toEqual([]);
  });

  it("onboarding claims count as studied", async () => {
    const { saveOnboarding } = await import("@/lib/database");
    const d = new CubeLabDB("test-" + newId());
    const p: Profile = { id: "me", completedAt: 1, updatedAt: 1, startAvgMs: null, goalMs: 20000, cross: "basic", f2l: "layer-by-layer", dailyMinutes: 35, claimed: ["2oll-sune", "lbl-edge-right"], proved: ["2oll-sune"] };
    await saveOnboarding(p, ["2oll-sune"], ["lbl-edge-right"], d);
    expect((await d.userAlgorithms.get("lbl-edge-right"))?.studiedAt).toBeGreaterThan(0);
    expect((await d.userAlgorithms.get("2oll-sune"))?.studiedAt).toBeGreaterThan(0);
  });
});
