/**
 * Recall answers are checked on cube state, so any algorithm that reaches the case's goal is
 * accepted from every presentation (all 4 pre-AUFs x 4 post-AUFs of the case setup).
 * The alternatives below are common published algorithms for each 2-look case.
 */
import { describe, expect, it } from "vitest";
import { TWO_LOOK_OLL, TWO_LOOK_PLL } from "@/data/algorithms";
import { checkCaseAlg, goalForCase, normalizeNotation } from "@/engines/cube-engine/case-check";
import { presentCase } from "@/engines/training-engine";

const ALTERNATIVES: Record<string, string[]> = {
  "2oll-dot": ["F R U R' U' F' f R U R' U' f'", "R U2 R2 F R F' U2 R' F R F'"],
  "2oll-line": ["F (R U R' U') F'", "y F R U R' U' F'"],
  "2oll-l": ["F U R U' R' F'", "y2 f R U R' U' f'"],
  "2oll-sune": ["R U R' U R U2' R'", "y2 L U L' U L U2 L'"],
  "2oll-antisune": ["R' U' R U' R' U2 R", "L' U' L U' L' U2 L"],
  "2oll-h": ["R U2 R' U' R U R' U' R U' R'", "F R U R' U' R U R' U' R U R' U' F'"],
  "2oll-pi": [
    "R U2 R2 U' R2 U' R2 U2 R",
    "R U2' R2' U' R2 U' R2' U2' R",
    "(R U2) (R2 U') (R2 U') (R2 U2 R)",
    "R' U2 R2 U R2 U R2 U2 R'",
    "L' U2 L2 U L2 U L2 U2 L'",
    "f R U R' U' f' F R U R' U' F'",
    "y R U2 R2 U' R2 U' R2 U2 R",
    "R U2 R2 U' R2 U' R2 U2 R U",
  ],
  "2oll-headlights": ["R2 D' R U2 R' D R U2 R", "R2 D R' U2 R D' R' U2 R' U2"],
  "2oll-t": ["y2 l' U' L U l F' L' F"],
  "2oll-bowtie": ["R' F R B' R' F' R B", "F R' F' r U R U' r'"],
  "2pll-headlights": [
    "x R2 F R F' R U2 r' U r U2", // Ja
    "R U R' F' R U R' U' R' F R2 U' R'", // Jb
    "x R' U R' D2 R U' R' D2 R2", // Aa
    "x L2 D2 L' U' L D2 L' U L'", // Ab
  ],
  "2pll-diagonal": ["R' U R' U' y R' F' R2 U' R' U R' F R F", "F R U' R' U' R U R' F' R U R' U' R' F R F' U2"],
  "2pll-ua": ["R U' R U R U R U' R' U' R2", "M2 U M' U2 M U M2"],
  "2pll-ub": ["R2 U R U R' U' R' U' R' U R'", "R' U R' U' R' U' R' U R U R2"],
  "2pll-h": ["M2 U' M2 U2 M2 U' M2", "R2 U2 R U2 R2 U2 R2 U2 R U2 R2"],
  "2pll-z": ["M2 U M2 U M' U2 M2 U2 M'", "M' U' M2 U' M2 U' M' U2 M2"],
};

const AUF_PICKS = [0.01, 0.26, 0.51, 0.76]; // presentCase picks "", U, U2, U'
const presentations = (c: (typeof TWO_LOOK_OLL)[number]) =>
  AUF_PICKS.flatMap((a) => AUF_PICKS.map((b) => { const v = [a, b]; let k = 0; return presentCase(c, () => v[k++]); }));

describe("recall check: every 2-look case, every angle, stored + common alternatives", () => {
  for (const c of [...TWO_LOOK_OLL, ...TWO_LOOK_PLL]) {
    it(`${c.id} (${c.name})`, async () => {
      const goal = goalForCase(c.stage, c.group);
      for (const setup of presentations(c)) {
        for (const alg of [...c.algs, ...ALTERNATIVES[c.id]]) {
          const r = await checkCaseAlg(setup, alg, goal);
          expect(r.ok, `${alg} on ${setup}`).toBe(true);
        }
      }
    });
  }
});

describe("recall check: still rejects wrong answers, and says why", () => {
  const pi = TWO_LOOK_OLL.find((c) => c.id === "2oll-pi")!;
  const goal = goalForCase(pi.stage, pi.group);
  it("rejects a near miss on Pi", async () => {
    const r = await checkCaseAlg(presentCase(pi), "R U2 R2 U R2 U' R2 U2 R", goal);
    expect(r.ok).toBe(false);
    if (!r.ok && r.reason === "wrong-result") expect(r.miss).toMatch(/break|facing up/);
  });
  it("rejects an algorithm for a different case and counts what is left", async () => {
    const r = await checkCaseAlg(presentCase(pi), "R U R' U R U2 R'", goal);
    expect(r).toMatchObject({ ok: false, reason: "wrong-result" });
    if (!r.ok && r.reason === "wrong-result") expect(r.miss).toMatch(/corner/);
  });
  it("says when F2L gets broken", async () => {
    const r = await checkCaseAlg(presentCase(pi), "R U R'", goal);
    if (!r.ok && r.reason === "wrong-result") expect(r.miss).toMatch(/first two layers/);
    else throw new Error("expected wrong-result");
  });
});

describe("notation people actually type", () => {
  it("normalizes typographic primes, commas, NBSP and glued moves", () => {
    expect(normalizeNotation("R U2 R2 U’ R2 U′ R2 U´ R")).toBe("R U2 R2 U' R2 U' R2 U' R");
    expect(normalizeNotation("R, U2, R²")).toBe("R U2 R2");
    expect(normalizeNotation("RU2R2U'R2U'R2U2R")).toBe("R U2 R2 U' R2 U' R2 U2 R");
    expect(normalizeNotation("(R U R' U')2 Rw r' x")).toBe("(R U R' U')2 Rw r' x");
    expect(normalizeNotation("[R, U], F")).toBe("[R, U] F");
  });
  it("keeps commutator commas, so [R, U] means R U R' U'", async () => {
    const line = TWO_LOOK_OLL.find((c) => c.id === "2oll-line")!;
    expect((await checkCaseAlg(presentCase(line), "F [R, U] F'", "orient-edges")).ok).toBe(true);
  });
  it("accepts Pi typed with smart quotes or without spaces", async () => {
    const pi = TWO_LOOK_OLL.find((c) => c.id === "2oll-pi")!;
    for (const t of ["R U2 R2 U’ R2 U’ R2 U2 R", "RU2R2U'R2U'R2U2R", "R, U2, R2, U', R2, U', R2, U2, R"]) {
      expect((await checkCaseAlg(presentCase(pi), t, "orient-all")).ok, t).toBe(true);
    }
  });
});
