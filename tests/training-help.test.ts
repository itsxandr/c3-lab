import { describe, expect, it } from "vitest";
import { ALL_CASES, ALL_SETS } from "@/data/algorithms";
import { hintLadder, studyNotes, techniqueNote } from "@/engines/training-engine/help";
import { recognitionOptions } from "@/engines/training-engine";

describe("per-stage learning help", () => {
  it("every case in every set has a technique note and where-to-look text", () => {
    for (const set of ALL_SETS) for (const c of set.cases) {
      const n = studyNotes(c);
      expect(n.technique.length, `${set.id}/${c.id}`).toBeGreaterThan(20);
      expect(n.look.length).toBeGreaterThan(10);
    }
  });

  it("uses the right wording for the group", () => {
    const get = (id: string) => ALL_CASES.find((c) => c.id === id)!;
    expect(techniqueNote(get("2oll-dot"))).toMatch(/dot/i);
    expect(techniqueNote(get("2pll-ua"))).toMatch(/U perms/);
    expect(techniqueNote(get("pll-y"))).toMatch(/no headlights/i);
    expect(techniqueNote(get("pll-t"))).toMatch(/headlights/i); // case-specific note wins
    expect(techniqueNote(get("f2l-1"))).toMatch(/both pieces are on top/i);
    expect(techniqueNote(get("f2l-41"))).toMatch(/slot/);
  });

  it("hint ladder starts with technique, then reveals growing prefixes of the algorithm that never exceed it", () => {
    for (const c of ALL_CASES) {
      const steps = hintLadder(c);
      expect(steps[0]).toBe(techniqueNote(c));
      const moves = c.algs[0].split(/\s+/);
      let last = 0;
      for (const s of steps.slice(1)) {
        const shown = s.replace(" …", "").split(" ");
        expect(shown.length).toBeGreaterThan(last);
        expect(shown.length).toBeLessThan(moves.length);
        expect(shown).toEqual(moves.slice(0, shown.length));
        last = shown.length;
      }
    }
  });

  it("recognition distractors stay within the stage (full sets included)", () => {
    for (const set of ALL_SETS) {
      const opts = recognitionOptions(set.cases[0], ALL_CASES);
      expect(opts).toHaveLength(4);
      expect(opts.every((o) => o.stage === set.cases[0].stage)).toBe(true);
      expect(new Set(opts.map((o) => o.id)).size).toBe(4);
    }
  });
});
