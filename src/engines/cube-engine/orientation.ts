/**
 * Bottom-colour support. cubing.js solves and displays with white on top (yellow bottom). A user who
 * solves with white on the bottom views the same cube turned over (x2). Only the view changes: face
 * turns, algorithms and case logic are identical, so we turn the displayed cube with a leading x2 and
 * move the piece-based stickering mask (Cross / F2L / OLL / PLL highlighting) along with it.
 */
import type { TwistyPlayerConfig } from "cubing/twisty";
import { getKPuzzle } from "./index";

export type StickeringMask = Exclude<NonNullable<TwistyPlayerConfig["experimentalStickeringMaskOrbits"]>, string>;

export type BottomColor = "white" | "yellow";

/** Whole-cube rotation that puts the chosen colour on the bottom, starting from cubing's yellow-bottom default. */
export const BOTTOM_ROTATION: Record<BottomColor, string> = { yellow: "", white: "x2" };

export function withBottom(setup: string, bottom: BottomColor): string {
  const rot = BOTTOM_ROTATION[bottom];
  return rot ? `${rot} ${setup}`.trim() : setup;
}

/**
 * The named stickering mask, moved along with the rotation. The mask is stored per piece, so the piece
 * that now sits where a masked piece used to sit takes over that mask. x2 leaves every orientation at 0,
 * which keeps the per-sticker order of each piece unchanged (checked in tests/orientation.test.ts).
 */
export async function maskForBottom(stickering: string, bottom: BottomColor): Promise<StickeringMask> {
  const rot = BOTTOM_ROTATION[bottom];
  const { puzzles } = await import("cubing/puzzles");
  const mask = await puzzles["3x3x3"].stickeringMask!(stickering as never);
  // Always hand the player an explicit mask: a named stickering does not clear a custom one.
  if (!rot) return mask;
  const pattern = (await getKPuzzle()).defaultPattern().applyAlg(rot);
  const orbits: StickeringMask["orbits"] = {};
  for (const [orbit, data] of Object.entries(mask.orbits)) {
    const pieces = pattern.patternData[orbit]?.pieces;
    if (!pieces) {
      orbits[orbit] = data;
      continue;
    }
    const moved = [...data.pieces];
    pieces.forEach((pieceAtPosition, position) => {
      moved[pieceAtPosition] = data.pieces[position];
    });
    orbits[orbit] = { pieces: moved };
  }
  return { ...mask, orbits };
}
