import { beforeAll, describe, expect, it } from "vitest";
import { COLORS, CROSS_EDGES, ROTATION_FOR, analyseCross, checkPlan, edgeStates, initCross, relabel, solveEdges } from "@/engines/cross-engine";
import { isCrossSolved, isSolved, normalizeOrientation, patternFrom } from "@/engines/cube-engine";
import { cubingJsProvider } from "@/engines/scramble-engine";

beforeAll(initCross);

describe("cross solver", () => {
  it("solved cube needs 0 moves", () => expect(analyseCross("", "yellow").optimal).toBe(0));
  it("single move scramble is undone optimally", () => {
    expect(analyseCross("F", "yellow").solutions).toContain("F'");
    expect(analyseCross("R2 F", "yellow").optimal).toBe(2);
  });

  it("solutions are optimal and verified by the cube engine on random states", async () => {
    // independent check: every returned solution solves the cross per cubing.js, and no shorter one exists (BFS bound via solver at depth-1)
    for (let i = 0; i < 8; i++) {
      const { scramble } = await cubingJsProvider.generate("333");
      const a = analyseCross(scramble, "yellow");
      expect(a.optimal).toBeLessThanOrEqual(8);
      for (const s of a.solutions) expect(await isCrossSolved(await patternFrom(`${scramble} ${s}`)), `${scramble} | ${s}`).toBe(true);
      const st = edgeStates(scramble);
      expect(solveEdges(st, CROSS_EDGES, CROSS_EDGES, { maxDepth: a.optimal - 1 })).toEqual([]);
    }
  }, 120000);

  it("colour relabelling is equivalent to rotating the cube", async () => {
    const A = "R U2 F' L D B2 U' R2";
    for (const c of COLORS) {
      const r = ROTATION_FOR[c];
      const inv = r ? `${r}'`.replace("2'", "2").replace("''", "") : "";
      const p = await patternFrom(`${r} ${relabel(A, c)} ${inv} ${A.split(" ").reverse().map((m) => (m.endsWith("'") ? m[0] : m.endsWith("2") ? m : m + "'")).join(" ")}`);
      expect(isSolved(p), c).toBe(true);
    }
  });

  it("white cross solutions solve the white (U) edges in WCA orientation", async () => {
    const { scramble } = await cubingJsProvider.generate("333");
    const a = analyseCross(scramble, "white");
    // held frame: x2 then solution; check on cubing.js with rotation applied
    // undo the x2 so we're back in WCA orientation, then the white (U-layer) edges must be home
    const p = normalizeOrientation(await patternFrom(`${scramble} x2 ${a.solutions[0]}`));
    const E = p.patternData.EDGES;
    expect([0, 1, 2, 3].every((i) => E.pieces[i] === i && E.orientation[i] === 0)).toBe(true);
    expect([4, 5, 6, 7].every((i) => E.pieces[i] === i && E.orientation[i] === 0)).toBe(false);
  }, 60000);

  it("plan checker", () => {
    expect(checkPlan("F", "yellow", "F'")).toEqual({ valid: true, solvesCross: true, length: 1, optimal: 1 });
    expect(checkPlan("F", "yellow", "F")).toMatchObject({ valid: true, solvesCross: false });
    expect(checkPlan("F", "yellow", "M2")).toMatchObject({ valid: false });
  });
});
