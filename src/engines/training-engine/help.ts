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
    default:
      return "";
  }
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
