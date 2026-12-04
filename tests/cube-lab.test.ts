import { describe, expect, it } from "vitest";
import { ALL_CASES } from "@/data/algorithms";
import { algLeaves, invertAlg, isSolvedModAUF, isSolved, notationError, patternAtStep, patternFrom } from "@/engines/cube-engine";

describe("3D Lab step sync", () => {
  it("expands groupings and repeats into leaves", () => {
    expect(algLeaves("(R U R' U')2 F")).toEqual(["R", "U", "R'", "U'", "R", "U", "R'", "U'", "F"]);
  });

  it("stepping through every leaf lands on the same state as the whole alg, for every case", async () => {
    for (const c of ALL_CASES) {
      for (const a of c.algs) {
        const setup = c.setup ?? invertAlg(c.algs[0]);
        const n = algLeaves(a).length;
        const stepped = await patternAtStep(setup, a, n);
        const whole = (await patternFrom(setup)).applyAlg(a);
        expect(stepped.isIdentical(whole), `${c.id}: ${a}`).toBe(true);
      }
    }
  });

  it("step 0 is the setup state and intermediate steps are not solved for PLL T", async () => {
    const t = ALL_CASES.find((c) => c.id === "pll-t")!;
    const setup = t.setup ?? invertAlg(t.algs[0]);
    expect((await patternAtStep(setup, t.algs[0], 0)).isIdentical(await patternFrom(setup))).toBe(true);
    expect(isSolvedModAUF(await patternAtStep(setup, t.algs[0], 3))).toBe(false);
    expect(isSolved(await patternAtStep("R U", "U' R'", 2))).toBe(true);
  });

  it("flags bad notation", () => {
    expect(notationError("R U R'")).toBeNull();
    expect(notationError("R U (")).not.toBeNull();
  });
});
