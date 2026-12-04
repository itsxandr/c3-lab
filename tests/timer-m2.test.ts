import { describe, expect, it } from "vitest";
import {
  averageOf,
  bestAverage,
  dnfRate,
  formatMs,
  formatSolve,
  histogram,
  initialTimerState,
  inspectionAlert,
  meanAndSD,
  meanOf,
  newRecords,
  parseImport,
  reduceTimer,
  sessionStats,
  solvesToCsv,
  splitDurations,
  toC3Json,
  trimCount,
} from "@/engines/timer-engine";

const sv = (t: number, p: "none" | "+2" | "DNF" = "none") => ({ timeMs: t, penalty: p });

describe("split mode", () => {
  const S = { inspection: false, holdToStartMs: 0, splitMode: true };
  it("records cross/F2L/OLL marks then stops on the 4th press", () => {
    let s = reduceTimer(initialTimerState, { type: "press", at: 0 }, S);
    expect(s.phase).toBe("ready");
    s = reduceTimer(s, { type: "release", at: 10 }, S);
    expect(s.phase).toBe("running");
    for (const at of [2010, 12010, 15010]) s = reduceTimer(s, { type: "press", at }, S);
    expect(s.phase).toBe("running");
    s = reduceTimer(s, { type: "press", at: 19010 }, S);
    expect(s.phase).toBe("stopped");
    expect(splitDurations(s)).toEqual({ cross: 2000, f2l: 10000, oll: 3000, pll: 4000 });
  });
  it("hold time 0 starts instantly", () => {
    const s = reduceTimer(reduceTimer(initialTimerState, { type: "press", at: 0 }, S), { type: "release", at: 1 }, S);
    expect(s.phase).toBe("running");
  });
});

describe("inspection alerts", () => {
  it("fires at 8 s and 12 s only once", () => {
    expect(inspectionAlert(7990, 8010)).toBe(8);
    expect(inspectionAlert(8010, 8100)).toBeNull();
    expect(inspectionAlert(11990, 12001)).toBe(12);
  });
});

describe("statistics (hand-calculated fixture)", () => {
  // 12 solves: 40..51 s, with one +2 on the 3rd (42 → 44) and a DNF on the 7th
  const solves = Array.from({ length: 12 }, (_, i) => sv((40 + i) * 1000));
  solves[2] = sv(42000, "+2");
  solves[6] = sv(46000, "DNF");
  it("trim counts follow WCA/csTimer", () => {
    expect(trimCount(5)).toBe(1);
    expect(trimCount(12)).toBe(1);
    expect(trimCount(50)).toBe(3);
    expect(trimCount(100)).toBe(5);
    expect(trimCount(1000)).toBe(50);
  });
  it("ao12 drops best (40) and DNF", () => {
    // remaining: 41,44,43,44,45,47,48,49,50 + ... compute: all effective except 40 and DNF
    const eff = [41, 44, 43, 44, 45, 47, 48, 49, 50, 51].map((x) => x * 1000);
    expect(averageOf(solves, 12)).toBe(Math.round(eff.reduce((a, b) => a + b) / 10));
  });
  it("mo3 has no trimming; DNF in window → DNF", () => {
    expect(meanOf(solves.slice(0, 3), 3)).toBe(Math.round((40000 + 41000 + 44000) / 3));
    expect(meanOf(solves.slice(4, 7), 3)).toBe(Infinity);
  });
  // first window 40,41,44(+2),43,44 → drop 40 and one 44 → (41+43+44)/3
  it("best ao5 scans windows", () => expect(bestAverage(solves, 5)).toBe(42667));
  it("mean, SD and DNF rate exclude DNFs", () => {
    const { mean } = meanAndSD(solves);
    expect(mean).toBe(Math.round([40, 41, 44, 43, 44, 45, 47, 48, 49, 50, 51].reduce((a, b) => a + b) * 1000 / 11));
    expect(dnfRate(solves)).toBeCloseTo(1 / 12);
  });
  it("sessionStats bundles everything", () => {
    const st = sessionStats(solves);
    expect(st.count).toBe(12);
    expect(st.solved).toBe(11);
    expect(st.best).toBe(40000);
    expect(st.worst).toBe(51000);
    expect(st.current.ao50).toBeNull();
  });
  it("PB detection", () => {
    expect(newRecords([sv(30000), sv(25000)])).toEqual(["single"]);
    expect(newRecords([sv(30000), sv(35000)])).toEqual([]);
    expect(newRecords([sv(50000), sv(50000), sv(50000), sv(20000)])).toContain("mo3");
  });
  it("histogram buckets by second", () => {
    expect(histogram([sv(40100), sv(40900), sv(42000)])).toEqual([
      { from: 40000, count: 2 },
      { from: 41000, count: 0 },
      { from: 42000, count: 1 },
    ]);
  });
});

describe("formatting", () => {
  it("truncates rather than rounds", () => expect(formatMs(19999)).toBe("19.99"));
  it("milliseconds precision", () => expect(formatMs(19999, 3)).toBe("19.999"));
  it("solve suffixes", () => {
    expect(formatSolve(sv(10000, "+2"))).toBe("12.00+");
    expect(formatSolve(sv(10000, "DNF"))).toBe("DNF(10.00)");
  });
});

describe("import / export", () => {
  const session = { name: "Main", createdAt: 1, solves: [{ timeMs: 42310, penalty: "+2" as const, scramble: "R U R'", createdAt: 5, comment: 'nice "one"' }] };
  it("c³ Lab JSON round-trips", () => {
    const parsed = parseImport(toC3Json([session], 9));
    expect(parsed.format).toBe("c3-lab");
    expect(parsed.sessions[0].solves[0]).toMatchObject({ timeMs: 42310, penalty: "+2", comment: 'nice "one"' });
  });
  it("CSV escapes quotes and computes result", () => {
    const csv = solvesToCsv("Main", session.solves);
    expect(csv.split("\n")[1]).toContain('"nice ""one"""');
    expect(csv.split("\n")[1]).toContain(",44310,");
  });
  it("parses a csTimer export with penalties and session names", () => {
    const cs = {
      session1: [
        [[0, 41230], "R U F", "", 1700000000],
        [[2000, 39000], "L D B", "pop", 1700000100],
        [[-1, 50000], "U2 F2", "", 1700000200],
      ],
      session2: [],
      properties: { sessionData: JSON.stringify({ 1: { name: "OH practice" }, 2: { name: 2 } }) },
    };
    const r = parseImport(JSON.stringify(cs));
    expect(r.format).toBe("cstimer");
    expect(r.sessions).toHaveLength(1);
    expect(r.sessions[0].name).toBe("csTimer: OH practice");
    expect(r.sessions[0].solves.map((s) => s.penalty)).toEqual(["none", "+2", "DNF"]);
    expect(r.sessions[0].solves[1]).toMatchObject({ timeMs: 39000, comment: "pop", createdAt: 1700000100000 });
  });
  it("rejects junk with a readable message", () => {
    expect(() => parseImport("nope")).toThrow(/not valid JSON/);
    expect(() => parseImport("{}")).toThrow(/Unrecognised/);
  });
});
