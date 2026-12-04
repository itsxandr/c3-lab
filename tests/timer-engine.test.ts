import { describe, expect, it } from "vitest";
import { averageOf, bestAverage, bestSingle, elapsedMs, formatMs, initialTimerState, inspectionPenalty, reduceTimer, tickTimer } from "@/engines/timer-engine";

const S = { inspection: true, holdToStartMs: 300, splitMode: false };

describe("timer state machine", () => {
  it("inspection -> hold -> ready -> run -> stop", () => {
    let s = reduceTimer(initialTimerState, { type: "press", at: 0 }, S);
    expect(s.phase).toBe("inspecting");
    s = reduceTimer(s, { type: "press", at: 8000 }, S);
    expect(s.phase).toBe("holding");
    s = tickTimer(s, 8400, S);
    expect(s.phase).toBe("ready");
    s = reduceTimer(s, { type: "release", at: 8500 }, S);
    expect(s.phase).toBe("running");
    expect(s.inspectionPenalty).toBe("none");
    s = reduceTimer(s, { type: "press", at: 26340 }, S);
    expect(s.phase).toBe("stopped");
    expect(elapsedMs(s, 99999)).toBe(17840);
  });
  it("releasing too early does not start", () => {
    let s = reduceTimer(initialTimerState, { type: "press", at: 0 }, { ...S, inspection: false });
    s = reduceTimer(s, { type: "release", at: 100 }, { ...S, inspection: false });
    expect(s.phase).toBe("idle");
  });
  it("applies inspection penalties", () => {
    expect(inspectionPenalty(14999)).toBe("none");
    expect(inspectionPenalty(16000)).toBe("+2");
    expect(inspectionPenalty(17500)).toBe("DNF");
  });
  it("cancel resets", () => expect(reduceTimer({ ...initialTimerState, phase: "running", startedAt: 1 }, { type: "cancel" }).phase).toBe("idle"));
});

describe("statistics", () => {
  const sv = (t: number, p: "none" | "+2" | "DNF" = "none") => ({ timeMs: t, penalty: p });
  it("ao5 trims best and worst", () => expect(averageOf([10, 20, 30, 40, 50].map((t) => sv(t * 1000)), 5)).toBe(30000));
  it("ao5 with one DNF counts it as worst", () => expect(averageOf([sv(10000), sv(20000), sv(30000), sv(40000), sv(1, "DNF")], 5)).toBe(30000));
  it("ao5 with two DNFs is DNF", () => expect(averageOf([sv(1, "DNF"), sv(20000), sv(30000), sv(40000), sv(1, "DNF")], 5)).toBe(Infinity));
  it("+2 is applied", () => expect(bestSingle([sv(10000, "+2"), sv(13000)])).toBe(12000));
  it("ao12 trims one each side", () => expect(averageOf(Array.from({ length: 12 }, (_, i) => sv((i + 1) * 1000)), 12)).toBe(6500));
  it("best average scans windows", () => expect(bestAverage([50, 10, 10, 10, 50, 50].map((t) => sv(t * 1000)), 3)).toBe(10000));
  it("formats", () => {
    expect(formatMs(19840)).toBe("19.84");
    expect(formatMs(65432)).toBe("1:05.43");
    expect(formatMs(Infinity)).toBe("DNF");
  });
});
