import { describe, expect, it } from "vitest";
import { averageOf, bestAverage, effectiveMs, meanOf, rollingAverage, sessionStats, type SolveLike } from "@/engines/timer-engine";

// deterministic pseudo-random solves, with some +2s, DNFs and fractional times
function solves(count: number, seed = 7): SolveLike[] {
  let x = seed;
  const rnd = () => ((x = (x * 1103515245 + 12345) % 2147483648) / 2147483648);
  return Array.from({ length: count }, () => {
    const r = rnd();
    return { timeMs: 15000 + rnd() * 45000, penalty: r < 0.04 ? "DNF" : r < 0.08 ? "+2" : "none" } as SolveLike;
  });
}

/** The straightforward definition: average of each window of n, computed independently. */
function naiveRolling(list: SolveLike[], n: number, kind: "ao" | "mo"): (number | null)[] {
  return list.map((_, i) => (i + 1 < n ? null : kind === "ao" ? averageOf(list.slice(0, i + 1), n) : meanOf(list.slice(0, i + 1), n)));
}

describe("rollingAverage (sliding sorted window)", () => {
  it.each([
    [3, "mo"],
    [5, "ao"],
    [12, "ao"],
    [50, "ao"],
    [100, "ao"],
  ] as const)("matches the per-window definition for %s (%s)", (n, kind) => {
    const list = solves(400, n);
    expect(rollingAverage(list, n, kind)).toEqual(naiveRolling(list, n, kind));
  });

  it("handles runs of DNFs and fewer solves than the window", () => {
    const list: SolveLike[] = [10000, 11000, 12000, 13000, 14000, 15000].map((t, i) => ({ timeMs: t, penalty: i === 2 || i === 3 ? "DNF" : "none" }));
    expect(rollingAverage(list, 5)).toEqual(naiveRolling(list, 5, "ao"));
    expect(rollingAverage(list.slice(0, 3), 5)).toEqual([null, null, null]);
    expect(rollingAverage(list, 5)[4]).toBe(Infinity);
  });

  it("keeps full session stats for a few thousand solves fast (ao1000 included)", () => {
    const list = solves(3000);
    const t0 = performance.now();
    const stats = sessionStats(list);
    const ms = performance.now() - t0;
    expect(stats.best_.ao1000).toBe(bestAverage(list, 1000));
    expect(stats.best).toBe(Math.min(...list.map(effectiveMs)));
    // the old re-sort-every-window version took well over a second here
    expect(ms).toBeLessThan(400);
  });
});
