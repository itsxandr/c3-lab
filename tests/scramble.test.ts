import { describe, expect, it } from "vitest";
import { cubingJsProvider } from "@/engines/scramble-engine";
import { isSolved, patternFrom } from "@/engines/cube-engine";

describe("scramble provider", () => {
  it("generates a random-state 3x3 scramble that is a legal, unsolved state", async () => {
    const s = await cubingJsProvider.generate("333");
    expect(s.randomState).toBe(true);
    expect(s.source).toBe("cubing.js");
    expect(s.scramble.split(" ").length).toBeGreaterThan(10);
    expect(isSolved(await patternFrom(s.scramble))).toBe(false);
  }, 60000);
});
