import { describe, expect, it } from "vitest";
import { F2L } from "@/data/algorithms/f2l";
import { f2lPairClass, invertAlg, isF2LSolved, isCrossSolved, patternFrom } from "@/engines/cube-engine";
import { checkCaseAlg } from "@/engines/cube-engine/case-check";

describe("F2L set (FR slot)", () => {
  it("has 41 cases covering 41 distinct pair classes (mod AUF)", async () => {
    expect(F2L.length).toBe(41);
    const classes = new Set<string>();
    for (const c of F2L) {
      const cls = await f2lPairClass(await patternFrom(invertAlg(c.algs[0])));
      expect(cls, c.id).not.toBeNull();
      expect(cls, c.id).not.toBe("solved");
      expect(cls, `${c.id} stored class`).toBe(c.pairClass);
      classes.add(cls!);
    }
    expect(classes.size).toBe(41);
  });

  it.each(F2L.map((c) => [c.id, c] as const))("%s: only the FR pair is disturbed, and the alg solves it with the cross intact", async (_id, c) => {
    for (const alg of c.algs) {
      const caseState = await patternFrom(invertAlg(c.algs[0]));
      expect(await isCrossSolved(caseState), "cross intact in the case").toBe(true);
      expect(await isF2LSolved(caseState), "case is genuinely unsolved").toBe(false);
      expect((await checkCaseAlg(invertAlg(c.algs[0]), alg, "f2l")).ok, alg).toBe(true);
    }
  });
});
