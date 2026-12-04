import { describe, expect, it } from "vitest";
import { invertAlg, isCrossSolved, isF2LSolved, isSolved, isSolvedModAUF, patternFrom } from "@/engines/cube-engine";

describe("cube engine basics", () => {
  it("solved cube is solved", async () => expect(isSolved(await patternFrom(""))).toBe(true));
  it("sexy move x6 is identity", async () => expect(isSolved(await patternFrom("(R U R' U')6"))).toBe(true));
  it("alg followed by inverse is identity", async () => {
    const a = "R U2 F' L D B2 R' M E S x y z";
    expect(isSolved(await patternFrom(`${a} ${invertAlg(a)}`))).toBe(true);
  });
  it("single U is solved mod AUF but not solved", async () => {
    const p = await patternFrom("U");
    expect(isSolved(p)).toBe(false);
    expect(isSolvedModAUF(p)).toBe(true);
  });
  it("whole-cube rotations do not unsolve", async () => expect(isSolved(await patternFrom("x y2 z'"))).toBe(true));
  it("R breaks F2L but U does not", async () => {
    expect(await isF2LSolved(await patternFrom("R"))).toBe(false);
    expect(await isF2LSolved(await patternFrom("U"))).toBe(true);
  });
  it("cross detection: R U R' keeps cross, F breaks it", async () => {
    expect(await isCrossSolved(await patternFrom("R U R'"))).toBe(true);
    expect(await isCrossSolved(await patternFrom("F"))).toBe(false);
  });
});
