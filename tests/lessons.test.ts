import { describe, expect, it } from "vitest";
import { LESSONS } from "@/data/lessons";
import { isCrossSolved, isF2LSolved, patternFrom } from "@/engines/cube-engine";

const demos = LESSONS.flatMap((l) => l.steps.filter((s) => s.demo).map((s) => [`${l.id} / ${s.title}`, s.demo!] as const));

describe("lesson demos are verified on cube state", () => {
  it("has demos", () => expect(demos.length).toBeGreaterThan(8));
  it.each(demos)("%s", async (_n, d) => {
    const check = d.goal === "cross" ? isCrossSolved : isF2LSolved;
    const start = await patternFrom(d.setup);
    expect(await check(start)).toBe(false);
    expect(await check(start.applyAlg(d.alg))).toBe(true);
  });
  it("lesson ids are unique", () => expect(new Set(LESSONS.map((l) => l.id)).size).toBe(LESSONS.length));
});
