import { describe, expect, it } from "vitest";
import { Alg } from "cubing/alg";
import { ALL_CASES, AlgorithmCase, BEGINNER_F2L, PLL, TWO_LOOK_OLL, TWO_LOOK_PLL } from "@/data/algorithms";
import { checkCaseAlg, goalForCase } from "@/engines/cube-engine/case-check";
import {
  caseSignatureModAUF,
  invertAlg,
  isCrossSolved,
  isF2LSolved,
  isFirstLayerSolved,
  isSolvedModAUF,
  lastLayerCycles,
  lastLayerProfile,
  patternFrom,
  runCase,
} from "@/engines/cube-engine";

const AUFS = ["", "U", "U2", "U'"];

/** Cycle structures over all post-AUFs that move the fewest last-layer pieces (ties kept). */
async function minimalCycleOptions(notation: string) {
  const opts: { edges: number[]; corners: number[] }[] = [];
  for (const a of AUFS) opts.push(await lastLayerCycles(await patternFrom(`${notation} ${a}`)));
  const size = (x: (typeof opts)[number]) => [...x.edges, ...x.corners].reduce((s, n) => s + n, 0);
  const min = Math.min(...opts.map(size));
  return opts.filter((o) => size(o) === min);
}

async function solvesWithAUF(setup: string, alg: string) {
  // Real solves allow an AUF before the alg (angle) and after it.
  for (const pre of AUFS) if (isSolvedModAUF((await runCase(`${setup} ${pre}`, alg)).result)) return true;
  return false;
}

describe("algorithm data", () => {
  it("has unique ids and parseable notation", () => {
    const ids = new Set<string>();
    for (const c of ALL_CASES) {
      AlgorithmCase.parse(c);
      expect(ids.has(c.id), c.id).toBe(false);
      ids.add(c.id);
      for (const a of c.algs) expect(() => new Alg(a)).not.toThrow();
    }
  });
});

describe.each(ALL_CASES.flatMap((c) => c.algs.map((alg, i) => ({ c, alg, i }))))(
  "$c.id alg #$i",
  ({ c, alg }) => {
    it("keeps F2L intact (last-layer algorithms)", async () => {
      if (c.stage === "f2l" || c.stage === "lbl") return; // F2L / beginner algs solve a slot; covered in tests/f2l.test.ts and below
      expect(await isF2LSolved(await patternFrom(alg))).toBe(true);
    });
    it("reaches its goal (setup -> alg) allowing a pre-AUF", async () => {
      const setup = c.setup ?? invertAlg(c.algs[0]);
      const goal = goalForCase(c.stage, c.group);
      if (goal === "solve") expect(await solvesWithAUF(setup, alg)).toBe(true);
      else expect((await checkCaseAlg(setup, alg, goal)).ok).toBe(true);
    });
  },
);

describe("PLL structure", () => {
  it.each(PLL.map((c) => [c.name, c] as const))("%s preserves orientation and matches its permutation type", async (_n, c) => {
    for (const alg of c.algs) {
      const prof = await lastLayerProfile(await patternFrom(alg));
      expect(prof.misorientedEdges + prof.misorientedCorners).toBe(0);
      const opts = await minimalCycleOptions(alg);
      expect(opts).toContainEqual({ edges: c.expect!.edgeCycles, corners: c.expect!.cornerCycles });
    }
  });

  it("all 21 PLLs are distinct cases (mod AUF)", async () => {
    const sigs = await Promise.all(PLL.map(async (c) => caseSignatureModAUF(await patternFrom(invertAlg(c.algs[0])))));
    expect(PLL.length).toBe(21);
    expect(new Set(sigs).size).toBe(21);
  });

  it("alternative algs solve the same case as the preferred alg", async () => {
    for (const c of PLL.filter((c) => c.algs.length > 1)) {
      const setup = invertAlg(c.algs[0]);
      for (const alg of c.algs.slice(1)) expect(await solvesWithAUF(setup, alg), c.id).toBe(true);
    }
  });
});

describe("2-look structure", () => {
  it.each(TWO_LOOK_OLL.map((c) => [c.name, c] as const))("OLL %s case has expected orientation profile", async (_n, c) => {
    const prof = await lastLayerProfile(await patternFrom(invertAlg(c.algs[0])));
    if (c.expect?.misorientedEdges !== undefined) expect(prof.misorientedEdges).toBe(c.expect.misorientedEdges);
    if (c.expect?.misorientedCorners !== undefined) expect(prof.misorientedCorners).toBe(c.expect.misorientedCorners);
  });
  it.each(TWO_LOOK_PLL.map((c) => [c.name, c] as const))("PLL %s case has expected permutation", async (_n, c) => {
    const opts = await minimalCycleOptions(c.algs[0]);
    expect(
      opts.some(
        (o) =>
          (!c.expect?.edgeCycles || JSON.stringify(o.edges) === JSON.stringify(c.expect.edgeCycles)) &&
          (!c.expect?.cornerCycles || JSON.stringify(o.corners) === JSON.stringify(c.expect.cornerCycles)),
      ),
    ).toBe(true);
  });
});

describe("beginner's first two layers", () => {
  it.each(BEGINNER_F2L.map((c) => [c.name, c] as const))("%s: case keeps the cross and only the step's own pieces are unsolved", async (_n, c) => {
    const p = await patternFrom(c.setup ?? invertAlg(c.algs[0]));
    // every beginner case starts from a finished cross
    expect(await isCrossSolved(p)).toBe(true);
    if (c.group === "First-layer corners") {
      expect(await isFirstLayerSolved(p)).toBe(false);
    } else {
      // middle-layer edge cases start with the whole first layer done
      expect(await isFirstLayerSolved(p)).toBe(true);
      expect(await isF2LSolved(p)).toBe(false);
    }
  });
  it("the repeat-R U R' U' alternatives really use the counts the notes give", () => {
    const reps = (c: (typeof BEGINNER_F2L)[number]) => c.algs.map((a) => a.match(/^(R U R' U' ?)+$/) ? a.split(" ").length / 4 : 0).filter(Boolean);
    expect(reps(BEGINNER_F2L.find((c) => c.id === "lbl-corner-right")!)).toEqual([1]);
    expect(reps(BEGINNER_F2L.find((c) => c.id === "lbl-corner-front")!)).toEqual([5]);
    expect(reps(BEGINNER_F2L.find((c) => c.id === "lbl-corner-up")!)).toEqual([3]);
    expect(reps(BEGINNER_F2L.find((c) => c.id === "lbl-corner-twisted")!)).toEqual([2]);
    expect(reps(BEGINNER_F2L.find((c) => c.id === "lbl-corner-twisted-2")!)).toEqual([4]);
  });
});
