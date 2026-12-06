import { describe, expect, it } from "vitest";
import { State } from "ts-fsrs";
import { PLL, TWO_LOOK_OLL, TWO_LOOK_PLL } from "@/data/algorithms";
import { checkCaseAlg, goalForCase } from "@/engines/cube-engine/case-check";
import { buildQueue, deriveStatus, presentCase, recognitionOptions, suggestGrade } from "@/engines/training-engine";
import { Rating } from "@/engines/retention-engine";

const seq = (vals: number[]) => {
  let i = 0;
  return () => vals[i++ % vals.length];
};

describe("checkCaseAlg accepts any correct algorithm", () => {
  const t = PLL.find((c) => c.id === "pll-t")!;
  it("accepts the stored T-perm from every angle", async () => {
    for (let k = 0; k < 6; k++) {
      const setup = presentCase(t);
      expect((await checkCaseAlg(setup, t.algs[0], "solve")).ok, setup).toBe(true);
    }
  });
  it("accepts a different valid algorithm (Jb solves nothing, but T via alternative does)", async () => {
    // T-perm written another way: (R U R' U') (R' F R2 U' R' U') (R U R' F')
    expect((await checkCaseAlg(presentCase(t), "(R U R' U') (R' F R2 U' R' U') (R U R' F')", "solve")).ok).toBe(true);
  });
  it("rejects a wrong algorithm and junk notation", async () => {
    expect(await checkCaseAlg(presentCase(t), "R U R' U R U2 R'", "solve")).toMatchObject({ ok: false, reason: "wrong-result" });
    expect(await checkCaseAlg(presentCase(t), "Q W E", "solve")).toMatchObject({ ok: false, reason: "invalid-notation" });
    expect(await checkCaseAlg(presentCase(t), "   ", "solve")).toMatchObject({ ok: false, reason: "invalid-notation" });
  });
  it("uses stage-appropriate goals for 2-look steps", async () => {
    for (const c of [...TWO_LOOK_OLL, ...TWO_LOOK_PLL]) {
      expect((await checkCaseAlg(presentCase(c), c.algs[0], goalForCase(c.stage, c.group))).ok, c.id).toBe(true);
    }
    // Sune does not orient a Dot case's edges
    const dot = TWO_LOOK_OLL.find((c) => c.id === "2oll-dot")!;
    expect((await checkCaseAlg(presentCase(dot), "R U R' U R U2 R'", "orient-edges")).ok).toBe(false);
  });
});

describe("queue", () => {
  const now = 1_000_000;
  const card = (due: number) => ({ due: new Date(due), state: State.Review, stability: 3, reps: 2 });
  it("puts due reviews before new cards and caps new ones", () => {
    const q = buildQueue({
      learning: ["a", "b"],
      cards: [
        { caseId: "a", skill: "recall", card: card(now - 10) },
        { caseId: "a", skill: "recognition", card: card(now + 999999) },
      ],
      now,
      newLimit: 2,
      rng: seq([0.3, 0.7]),
    });
    expect(q[0]).toMatchObject({ caseId: "a", skill: "recall", isNew: false });
    expect(q.slice(1).every((i) => i.isNew)).toBe(true);
    expect(q.length).toBe(3);
    expect(q.find((i) => i.caseId === "a" && i.skill === "recognition")).toBeUndefined();
  });
  it("filters by skill", () => {
    const q = buildQueue({ learning: ["a"], cards: [], now, newLimit: 10, skills: ["recognition"] });
    expect(q).toEqual([{ caseId: "a", skill: "recognition", isNew: true, due: now }]);
  });
});

describe("recognition options", () => {
  it("contains the answer and distinct distractors from the same set", () => {
    const t = PLL.find((c) => c.id === "pll-t")!;
    const opts = recognitionOptions(t, PLL);
    expect(opts).toHaveLength(4);
    expect(opts.map((o) => o.id)).toContain("pll-t");
    expect(new Set(opts.map((o) => o.id)).size).toBe(4);
    expect(opts.every((o) => o.stage === "pll")).toBe(true);
  });
});

describe("grading and mastery", () => {
  const t = PLL.find((c) => c.id === "pll-t")!;
  it("suggests grades from correctness and time", () => {
    expect(suggestGrade("recognition", t, false, 500)).toBe(Rating.Again);
    expect(suggestGrade("recognition", t, true, 1000)).toBe(Rating.Easy);
    expect(suggestGrade("recognition", t, true, 2400)).toBe(Rating.Good);
    expect(suggestGrade("recognition", t, true, 9000)).toBe(Rating.Hard);
  });
  it("derives status from separate skills", () => {
    const c = (stability: number) => ({ stability, state: State.Review, reps: 3 });
    expect(deriveStatus(false, {})).toBe("unlearned");
    expect(deriveStatus(true, {})).toBe("learning");
    expect(deriveStatus(true, { recognition: c(5) })).toBe("recognized");
    expect(deriveStatus(true, { recognition: c(1), recall: c(4) })).toBe("memorized");
    expect(deriveStatus(true, { recall: c(8), execution: c(8) })).toBe("consistent");
    expect(deriveStatus(true, { recognition: c(30), recall: c(30), execution: c(30) })).toBe("mastered");
  });
});
