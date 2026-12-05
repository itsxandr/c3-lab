import { describe, expect, it } from "vitest";
import { OLL } from "@/data/algorithms/oll";
import { getLayerInfo, invertAlg, isF2LSolved, lastLayerProfile, normalizeOrientation, patternFrom } from "@/engines/cube-engine";
import { checkCaseAlg } from "@/engines/cube-engine/case-check";

describe("OLL set", () => {
  it("has 57 cases", () => expect(OLL.length).toBe(57));
  it.each(OLL.map((c) => [c.id, c] as const))("%s keeps F2L and orients the whole last layer", async (_id, c) => {
    for (const alg of c.algs) {
      expect(await isF2LSolved(await patternFrom(alg)), "F2L").toBe(true);
      expect((await checkCaseAlg(c.setup ?? invertAlg(c.algs[0]), alg, "orient-all")).ok, "orients its case").toBe(true);
    }
  });
  it("all cases are distinct and none is already oriented (mod AUF)", async () => {
    const sigs = new Set<string>();
    for (const c of OLL) {
      const state = await patternFrom(invertAlg(c.algs[0]));
      const prof = await lastLayerProfile(state);
      expect(prof.misorientedEdges + prof.misorientedCorners, c.id).toBeGreaterThan(0);
      sigs.add(await orientationSignature(c.algs[0]));
    }
    expect(sigs.size).toBe(57);
  });
});

/** Orientation-only signature of a case, minimised over the four U rotations (permutation ignored). */
async function orientationSignature(alg: string): Promise<string> {
  const info = await getLayerInfo();
  const sigs: string[] = [];
  for (const pre of ["", "U", "U2", "U'"]) {
    const p = (await patternFrom(`${invertAlg(alg)} ${pre}`));
    const n = normalizeOrientation(p);
    const E = n.patternData.EDGES, C = n.patternData.CORNERS;
    // positions in a fixed ring order around the top layer
    sigs.push(info.uEdges.map((i) => E.orientation[i]).join("") + "|" + info.uCorners.map((i) => C.orientation[i]).join(""));
  }
  return sigs.sort()[0];
}
