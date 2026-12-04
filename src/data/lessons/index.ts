/**
 * Lesson content. Every demo is checked by tests/lessons.test.ts: starting from `setup`,
 * the demo `alg` must reach `goal`, and the setup must not already satisfy it.
 * Demos use yellow on bottom (WCA orientation) so they line up with the cube engine;
 * the text explains that the same applies to whatever cross colour you use.
 */
import { CROSS_INSERTS } from "@/data/cross-inserts";
import { F2L_BASIC_INSERTS } from "@/data/f2l-inserts";
import { invertAlg } from "@/engines/cube-engine";

export type DemoGoal = "cross" | "f2l";

export interface Demo {
  caption: string;
  setup: string;
  alg: string;
  goal: DemoGoal;
  stickering: "Cross" | "F2L" | "full";
}

export interface LessonStep {
  title: string;
  body: string[];
  demo?: Demo;
}

export interface Lesson {
  id: string;
  track: "cross" | "advanced-cross" | "f2l" | "last-layer";
  title: string;
  summary: string;
  minutes: number;
  steps: LessonStep[];
  /** where to practise after the lesson */
  practice?: { label: string; href: string };
}

const ins = (pos: string, ori: "oriented" | "flipped") => CROSS_INSERTS.find((c) => c.position === pos && c.orientation === ori)!;
const insDemo = (pos: string, ori: "oriented" | "flipped", caption: string): Demo => {
  const c = ins(pos, ori);
  return { caption, setup: c.setup, alg: c.solutions[0], goal: "cross", stickering: "Cross" };
};

export const LESSONS: Lesson[] = [
  {
    id: "cross-1-edges",
    track: "cross",
    title: "1 · Meet the cross edges",
    summary: "Find the four edges you need and see where they belong.",
    minutes: 5,
    steps: [
      {
        title: "Four edges, one colour",
        body: [
          "The cross is the four edges that carry your cross colour (most people start with white). Each also has a second colour, which must match the centre beside it.",
          "Centres never move relative to each other, so the white–green edge always belongs between the white and green centres.",
          "In this app the 3D demos show the cross on the bottom (yellow-bottom WCA orientation for the engine). The technique is identical for white: just hold white on the bottom.",
        ],
      },
      {
        title: "A solved cross from below",
        body: ["A finished cross: the bottom face shows a plus sign, and each edge's side colour matches its centre. Only the cross pieces are coloured in this demo."],
        demo: { caption: "Scramble one edge out with F, then put it back.", setup: "F", alg: "F'", goal: "cross", stickering: "Cross" },
      },
    ],
    practice: { label: "Try the inspection trainer", href: "/learn/cross-lab" },
  },
  {
    id: "cross-2-orientation",
    track: "cross",
    title: "2 · Good and flipped edges",
    summary: "Why an edge in the right spot can still be wrong, and how to fix it.",
    minutes: 6,
    steps: [
      {
        title: "Orientation",
        body: [
          "An edge has two stickers, so it can sit in its slot the right way or flipped. A flipped cross edge shows its cross colour on the side.",
          "Top-layer edges with the cross colour facing up are the easy ones: line up above the target and turn that face twice.",
        ],
        demo: insDemo("UF", "oriented", "Cross colour facing up above its slot: F2."),
      },
      {
        title: "Fixing a flipped edge",
        body: ["If the cross colour faces sideways in the top layer, a short 3-move insert brings it in the right way round without breaking the edges you already solved."],
        demo: insDemo("UR", "flipped", "Flipped edge on the top layer: R' F R."),
      },
    ],
    practice: { label: "Edge-by-edge drill", href: "/learn/cross-lab?mode=drill" },
  },
  {
    id: "cross-3-every-position",
    track: "cross",
    title: "3 · One edge from anywhere",
    summary: "The shortest way in from every position, found by computer search.",
    minutes: 8,
    steps: [
      {
        title: "The middle layer",
        body: ["A middle-layer edge usually goes in with one turn of the side face. Turning the wrong way puts it in flipped, so check which sticker is facing you first."],
        demo: insDemo("FR", "flipped", "Middle layer: one move."),
      },
      {
        title: "When a solved edge is in the way",
        body: ["If the direct turn would knock out a solved edge, move the bottom layer out of the way first, insert, then put it back: D R' D'. That's the three-move insert."],
        demo: insDemo("FR", "oriented", "Move the cross, insert, restore: D R' D'."),
      },
      {
        title: "Flipped in place",
        body: ["An edge already in its slot but flipped takes four moves to fix while keeping the rest. Usually it's better to plan around it during inspection."],
        demo: insDemo("DF", "flipped", "Flipped in its own slot: 4 moves."),
      },
    ],
    practice: { label: "See all insert cases", href: "/learn/inserts" },
  },
  {
    id: "cross-4-relative",
    track: "cross",
    title: "4 · Solve edges relative to each other",
    summary: "Stop chasing centres: build the cross pieces next to each other and align once.",
    minutes: 6,
    steps: [
      {
        title: "Relative placement",
        body: [
          "You don't need each edge to match its centre while you build. You need the edges in the right order around the bottom (e.g. green, red, blue, orange going clockwise).",
          "Insert edges next to each other in the correct relative position, then one final D turn aligns all four with their centres. This saves moves on most scrambles.",
        ],
        demo: { caption: "Two edges placed relative to each other, then one D aligns them.", setup: "D F' D'", alg: "D F D'", goal: "cross", stickering: "Cross" },
      },
    ],
  },
  {
    id: "cross-5-planning",
    track: "cross",
    title: "5 · Plan the whole cross in inspection",
    summary: "Use your 15 seconds to plan all four edges, then execute without pausing.",
    minutes: 10,
    steps: [
      {
        title: "A routine for inspection",
        body: [
          "1. Find all four cross edges (2–3 s).",
          "2. Pick the two edges that are easiest together and plan them first.",
          "3. Track where those moves send the remaining edges, then plan them.",
          "4. Execute the whole cross with your eyes already looking for the first F2L pair.",
          "Target: 8 moves or fewer is the WCA-solver average; every cross can be done in at most 8. Aim to plan 6–7 move crosses consistently.",
        ],
      },
    ],
    practice: { label: "Inspection trainer", href: "/learn/cross-lab" },
  },
  {
    id: "f2l-1-basic",
    track: "f2l",
    title: "F2L 1 · The four basic insertions",
    summary: "Every F2L case reduces to one of these four endings.",
    minutes: 10,
    steps: F2L_BASIC_INSERTS.map((b) => ({
      title: b.name,
      body: [b.idea],
      demo: { caption: b.alg, setup: invertAlg(b.alg), alg: b.alg, goal: "f2l" as const, stickering: "F2L" as const },
    })),
    practice: { label: "Practise in the 3D Lab", href: "/cube-lab" },
  },
  {
    id: "f2l-2-intuitive",
    track: "f2l",
    title: "F2L 2 · Pairing intuitively",
    summary: "Make a pair, then use a basic insertion. No memorisation.",
    minutes: 10,
    steps: [
      {
        title: "The idea",
        body: [
          "F2L solves a corner and its edge together. If they're not paired, use the empty slot and U moves to bring them next to each other, then insert with one of the four basic endings.",
          "Keep the cross on the bottom, work on slots at front-right or front-left, and avoid cube rotations where you can (use U moves instead).",
          "Look for the next pair while inserting the current one: that's how F2L gets fast.",
        ],
        demo: { caption: "Split pair: U R U' R' pairs and inserts.", setup: invertAlg("U R U' R'"), alg: "U R U' R'", goal: "f2l", stickering: "F2L" },
      },
    ],
    practice: { label: "Full F2L cases (algorithm library)", href: "/algorithms#f2l" },
  },
  {
    id: "ll-1-two-look",
    track: "last-layer",
    title: "Last layer · 2-Look OLL and PLL",
    summary: "16 algorithms that make your last layer reliable before learning full OLL/PLL.",
    minutes: 5,
    steps: [
      {
        title: "Four looks become two",
        body: [
          "2-Look OLL: first orient the edges (3 cases: dot, line, L) to make a yellow cross, then orient the corners (7 cases).",
          "2-Look PLL: first permute the corners (2 cases), then the edges (4 cases: Ua, Ub, H, Z).",
          "Learn them in the Training page: start with Guided mode for each case, then let spaced repetition schedule your reviews.",
        ],
      },
    ],
    practice: { label: "Start 2-look training", href: "/training" },
  },
];

export const TRACKS: { id: Lesson["track"]; title: string; desc: string }[] = [
  { id: "cross", title: "Cross fundamentals", desc: "Rank 1: plan and solve the cross efficiently." },
  { id: "f2l", title: "F2L foundations", desc: "Rank 1–2: basic insertions and intuitive pairing." },
  { id: "last-layer", title: "2-Look last layer", desc: "Rank 3: a reliable last layer with 16 algorithms." },
];
