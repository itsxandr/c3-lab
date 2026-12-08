/**
 * Per-stage learning help: what to look at, how to recognise the case, and the hint ladder for recall.
 * Text is generic per stage and group (so it is true for every case in it); moves come from the case data.
 */
import type { AlgorithmCase } from "@/data/algorithms";
import { lookAtHint } from "@/engines/cube-engine/orientation";

/** One short line on how to recognise / think about a case of this kind. */
export function techniqueNote(c: AlgorithmCase): string {
  if (c.recognition) return c.recognition;
  switch (c.stage) {
    case "2lk-oll":
      return c.group === "Edges"
        ? "Look at the four top edges only: none facing up is a dot, two next to each other is an L, two opposite is a line. Ignore the corners."
        : "The top edges already form a cross. Count the corners already showing the top colour on top; the pattern of the rest (and which side the stickers face) names the case.";
    case "2lk-pll":
      return c.group === "Corners"
        ? "Look for headlights (two matching corners side by side). Headlights mean an adjacent swap; none means a diagonal swap."
        : "The corners are solved. Check the edges: exactly one edge in place is a 3-cycle (U perms); none in place is H or Z.";
    case "oll":
      return "Match the top-colour pattern first (which stickers face up), then the side stickers that point sideways. The shape of the top pattern is the case.";
    case "pll":
      switch (c.group) {
        case "Corners only":
          return "The edges are already solved; only corners move (a 3-cycle for the A perms, two swaps for E).";
        case "Edges only":
          return "The corners are already solved; only edges move (U perms, H, Z).";
        case "Adjacent swap":
          return "Two neighbouring corners swap along with two edges. Look for one pair of headlights on a side.";
        case "Diagonal swap":
          return "Two diagonal corners swap along with two edges. There are no headlights anywhere.";
        default:
          return "A 3-cycle of corners and a 3-cycle of edges (G perms). Look for one pair of headlights and a bar on the other sides.";
      }
    case "f2l":
      switch (c.group) {
        case "Corner and edge in U layer":
          return "Both pieces are on top. Pair them (corner next to its edge, matching colours), then insert the pair into the slot. Keep the cross and the other pairs untouched.";
        case "Corner in slot, edge in U layer":
          return "The corner is stuck in the slot. Bring it up (or insert it with the edge) so they pair as you go, without touching the cross.";
        case "Corner in U layer, edge in slot":
          return "The edge is in the slot. Lift the pair out together, or take the edge out first, then re-insert as a pair.";
        default:
          return "Both pieces are in the slot but not as a pair. Take them out without breaking the cross, pair them on top, then insert.";
      }
    case "lbl":
      return c.group === "First-layer corners"
        ? "Find a corner with your cross colour, turn the top so it sits right above its slot (front-right), and insert it. Repeating R U R' U' always works: 1, 3 or 5 times from the top."
        : "Find a top-layer edge without the top colour, turn the top until its front colour matches the centre below it, then insert it right or left, whichever centre its top colour matches.";
    default:
      return "";
  }
}

/** Short stage name for labels ("2-look OLL · Sune", "Beginner · Edge goes right"). */
export function stageLabel(stage: string): string {
  if (stage === "lbl") return "Beginner";
  return stage.toUpperCase().replace("2LK-", "2-look ");
}

const FACE: Record<string, { name: string; cw: string; ccw: string }> = {
  R: { name: "right face", cw: "up, away from you", ccw: "down, toward you" },
  L: { name: "left face", cw: "down, toward you", ccw: "up, away from you" },
  U: { name: "top layer", cw: "to the left", ccw: "to the right" },
  D: { name: "bottom layer", cw: "to the right", ccw: "to the left" },
  F: { name: "front face", cw: "clockwise, like a clock you are looking at", ccw: "counter-clockwise" },
  B: { name: "back face", cw: "counter-clockwise as you look at the front", ccw: "clockwise as you look at the front" },
  M: { name: "middle slice (between left and right)", cw: "down, toward you, like L", ccw: "up, away from you, like L'" },
  E: { name: "middle layer (between top and bottom)", cw: "to the right, like D", ccw: "to the left, like D'" },
  S: { name: "middle slice (between front and back)", cw: "clockwise, like F", ccw: "counter-clockwise, like F'" },
  x: { name: "whole cube", cw: "so the front comes up on top, like R", ccw: "so the front goes down to the bottom, like R'" },
  y: { name: "whole cube", cw: "to the left, like U", ccw: "to the right, like U'" },
  z: { name: "whole cube", cw: "clockwise, like F", ccw: "counter-clockwise, like F'" },
};

/** One move of notation in plain words, for step-by-step study ("R' : right face down, toward you"). */
export function describeMove(move: string): string {
  const m = move.match(/^([RLUDFBMESxyz]|[rludfb])(w?)(2?)('?)$/);
  if (!m) return move;
  const [, raw, w, two, prime] = m;
  const wide = !!w || /[rludfb]/.test(raw);
  const f = FACE[raw.toUpperCase()] ?? FACE[raw];
  if (!f) return move;
  const what = wide ? `${f.name} and the middle layer with it` : f.name;
  if (two) return `${move}: turn the ${what} twice (half turn)`;
  return `${move}: turn the ${what} ${prime ? f.ccw : f.cw}`;
}

/** Split an algorithm into single moves (repeat groups are already written out in the data). */
export function movesOf(alg: string): string[] {
  return alg.split(/\s+/).filter(Boolean);
}

/** Everything the study step shows besides the moves. */
export function studyNotes(c: AlgorithmCase): { look: string; technique: string } {
  return { look: lookAtHint(c.stage), technique: techniqueNote(c) };
}

/** Moves revealed per hint: shorter chunks for the short F2L algorithms. */
export const hintChunk = (c: AlgorithmCase) => (c.stage === "f2l" ? 2 : 3);

/**
 * Hint ladder for recall. Step 1 is the technique note (no moves), then every step reveals `hintChunk`
 * more moves of the preferred algorithm.
 */
export function hintLadder(c: AlgorithmCase): string[] {
  const moves = c.algs[0].split(/\s+/);
  const chunk = hintChunk(c);
  const steps = [techniqueNote(c)];
  for (let n = chunk; n < moves.length; n += chunk) steps.push(`${moves.slice(0, n).join(" ")} …`);
  return steps;
}
