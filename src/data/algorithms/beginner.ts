import type { AlgorithmCase } from "./schema";

/**
 * Beginner's (layer-by-layer) method, first two layers: the bottom corners after the cross, then the
 * middle-layer edges. Cases are for the front-right slot (the left-edge case inserts at front-left).
 * Every algorithm, including the "repeat R U R' U'" counts, is checked on cube state in tests/algorithms.test.ts.
 */
const SRC = "Standard beginner's (layer-by-layer) method";
const base = { stage: "lbl" as const, source: SRC, verification: "machine-validated" as const, difficulty: "beginner" as const };
const CORNERS = "First-layer corners";
const EDGES = "Second-layer edges";
const rep = (n: number) => Array(n).fill("R U R' U'").join(" ");

export const BEGINNER_F2L: AlgorithmCase[] = [
  {
    ...base, id: "lbl-corner-right", name: "Corner on top, cross colour facing right", group: CORNERS,
    algs: ["R U R'", rep(1)],
    recognition: "The corner sits in the top layer right above its slot (front-right), with your cross colour on the right side. R U R' drops it straight in. This is the same as doing R U R' U' once.",
  },
  {
    ...base, id: "lbl-corner-front", name: "Corner on top, cross colour facing you", group: CORNERS,
    algs: ["F' U' F", "U R U' R'", rep(5)],
    recognition: "The corner sits in the top layer right above its slot, with your cross colour facing you (front). F' U' F or U R U' R' puts it in. Repeating R U R' U' also works: 5 times.",
  },
  {
    ...base, id: "lbl-corner-up", name: "Corner on top, cross colour facing up", group: CORNERS,
    algs: ["R U2 R' U' R U R'", rep(3)],
    recognition: "The corner sits in the top layer above its slot with your cross colour facing up. Turn it to the side first (R U2 R' U'), then insert it (R U R'). Repeating R U R' U' also works: 3 times.",
  },
  {
    ...base, id: "lbl-corner-twisted", name: "Corner in its slot, twisted", group: CORNERS,
    algs: [rep(2), "R U R' U' R U R'"],
    recognition: "The corner is already in its bottom slot but twisted, so your cross colour shows on a side. Repeat R U R' U' until it is solved: here twice.",
  },
  {
    ...base, id: "lbl-corner-twisted-2", name: "Corner in its slot, twisted the other way", group: CORNERS,
    algs: ["U R U' R' U R U' R'", rep(4)],
    recognition: "The corner is in its bottom slot, twisted the other way. Repeating R U R' U' solves it in 4 goes; U R U' R' twice is the same thing in fewer moves.",
  },
  {
    ...base, id: "lbl-edge-right", name: "Edge goes right", group: EDGES,
    algs: ["U R U' R' U' F' U F"],
    recognition: "The edge is in the top layer at the front. Its front colour matches the front centre and its top colour matches the right centre, so it goes into the front-right slot. Turn the top away (U), bring the corner out and back (R U' R'), then pair the edge in (U' F' U F).",
  },
  {
    ...base, id: "lbl-edge-left", name: "Edge goes left", group: EDGES,
    algs: ["U' L' U L U F U' F'"],
    recognition: "The edge is in the top layer at the front. Its front colour matches the front centre and its top colour matches the left centre, so it goes into the front-left slot. It is the mirror of the right insert.",
  },
  {
    ...base, id: "lbl-edge-flipped", name: "Edge in its slot, flipped", group: EDGES,
    algs: ["U R U' R' U' F' U F U' R U' R' U' F' U F"],
    recognition: "The middle edge is in its slot but flipped. Do the right insert once to pop it out to the top, turn the top twice (U2), then insert it again with the right insert.",
  },
];
