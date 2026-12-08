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

export const CUBE_COLORS = { white: "#ffffff", yellow: "#ffd500", green: "#009b48", blue: "#0046ad", red: "#b71234", orange: "#ff5800" } as const;
export type CubeColor = keyof typeof CUBE_COLORS;

/**
 * The colour on each face when the cube is held in the standard viewing position (U up, F toward you,
 * R on your right) for the chosen bottom colour. Algorithms are written for this position.
 */
export function viewerFaces(bottom: BottomColor): { U: CubeColor; D: CubeColor; F: CubeColor; B: CubeColor; R: CubeColor; L: CubeColor } {
  // cubing default: white top, yellow bottom, green front, blue back, red right, orange left; x2 swaps U/D and F/B
  return bottom === "white"
    ? { U: "yellow", D: "white", F: "blue", B: "green", R: "red", L: "orange" }
    : { U: "white", D: "yellow", F: "green", B: "blue", R: "red", L: "orange" };
}

/** Where to look for a stage of the solve, in words. */
export function lookAtHint(stage: string | undefined): string {
  switch (stage) {
    case "lbl":
      return "Front-right: the slot between the front and right faces, and the top-layer pieces right above it.";
    case "f2l":
      return "Front-right slot: the corner and edge between the front and right faces.";
    case "oll":
    case "2lk-oll":
      return "Top layer: match the top-face pattern, with the first two layers solved underneath.";
    case "pll":
    case "2lk-pll":
      return "Top layer: the side stickers (headlights, bars) decide the case. Front is the face toward you.";
    default:
      return "Hold the cube so the front face is toward you.";
  }
}

/** Camera the player starts with, and returns to on "Reset view". */
export const DEFAULT_CAMERA = { latitude: 35, longitude: 30, distance: 6 } as const;
