import { describe, expect, it } from "vitest";
import { caseScramble } from "@/engines/scramble-engine/case-scramble";
import { caseSignatureModAUF, invertAlg, patternFrom } from "@/engines/cube-engine";
import { ALL_CASES } from "@/data/algorithms";

describe("case scrambles", () => {
  it.each(["pll-t", "pll-ua", "2oll-sune", "2oll-dot", "pll-gc", "oll-1", "oll-21", "oll-57", "f2l-1", "f2l-24", "f2l-41"])("%s scramble reproduces the case using face turns only", async (id) => {
    const c = ALL_CASES.find((x) => x.id === id)!;
    const { scramble } = await caseScramble(id);
    expect(scramble).toMatch(/^([URFDLB]['2]?\s?)+$/);
    const want = await caseSignatureModAUF(await patternFrom(invertAlg(c.algs[0])));
    const got = await caseSignatureModAUF(await patternFrom(scramble));
    expect(got).toBe(want);
  }, 60000);
});
