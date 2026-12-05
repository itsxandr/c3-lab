/**
 * Swap arrows for last-layer permutation cases, computed from the cube state (never hand-drawn).
 * Positions are the 8 outer slots of the top layer as seen from above with the front at the bottom
 * (the same view as cubing's "experimental-2D-LL"). Coordinates use that SVG's viewBox: the top face
 * spans 32..224 with a 64-unit cell.
 */
import { Alg } from "cubing/alg";
import { getKPuzzle, normalizeOrientation, patternFrom } from "./index";

export interface Pt {
  x: number;
  y: number;
}
export interface SwapArrow {
  kind: "edge" | "corner";
  from: Pt;
  to: Pt;
  /** true for a 2-cycle (swap): drawn with a head on both ends */
  both: boolean;
}

// cubing's piece order for the U layer slots: edges UF UR UB UL, corners UFR URB UBL ULF (verified by test).
const CELL = 64;
const c = (col: number, row: number): Pt => ({ x: 32 + CELL * col + CELL / 2, y: 32 + CELL * row + CELL / 2 });
export const EDGE_POS: Record<number, Pt> = { 0: c(1, 2), 1: c(2, 1), 2: c(1, 0), 3: c(0, 1) };
export const CORNER_POS: Record<number, Pt> = { 0: c(2, 2), 1: c(2, 0), 2: c(0, 0), 3: c(0, 2) };

const AUFS = ["", "U", "U2", "U'"];

/** Where each piece lives when the last layer is solved after a given AUF. */
async function homesAfter(auf: string, orbit: "EDGES" | "CORNERS") {
  const kp = await getKPuzzle();
  const s = kp.defaultPattern().applyAlg(new Alg(auf || ""));
  const pieces = s.patternData[orbit].pieces;
  const home: number[] = [];
  pieces.forEach((piece, slot) => (home[piece] = slot));
  return home;
}

interface Move {
  from: number;
  to: number;
}

async function movesFor(pieces: number[], slots: number[], auf: string, orbit: "EDGES" | "CORNERS"): Promise<Move[]> {
  const home = await homesAfter(auf, orbit);
  return slots.filter((s) => home[pieces[s]] !== s).map((s) => ({ from: s, to: home[pieces[s]] }));
}

/** Arrows for the last-layer permutation of `setup` (the case as it is before it is solved). */
export async function permutationArrows(setup: string): Promise<SwapArrow[]> {
  const p = normalizeOrientation(await patternFrom(setup));
  const E = p.patternData.EDGES.pieces;
  const C = p.patternData.CORNERS.pieces;
  const edgeSlots = [0, 1, 2, 3];
  const cornerSlots = [0, 1, 2, 3];
  // choose the final AUF that leaves the fewest pieces to move (PLL is solved "modulo AUF")
  let best: { e: Move[]; c: Move[] } | null = null;
  for (const a of AUFS) {
    const e = await movesFor(E, edgeSlots, a, "EDGES");
    const co = await movesFor(C, cornerSlots, a, "CORNERS");
    if (!best || e.length + co.length < best.e.length + best.c.length) best = { e, c: co };
  }
  const out: SwapArrow[] = [];
  const build = (moves: Move[], kind: "edge" | "corner", pos: Record<number, Pt>) => {
    const byFrom = new Map(moves.map((m) => [m.from, m.to]));
    const done = new Set<number>();
    for (const m of moves) {
      if (done.has(m.from)) continue;
      if (byFrom.get(m.to) === m.from) {
        done.add(m.from);
        done.add(m.to);
        out.push({ kind, from: pos[m.from], to: pos[m.to], both: true });
      } else {
        done.add(m.from);
        out.push({ kind, from: pos[m.from], to: pos[m.to], both: false });
      }
    }
  };
  build(best!.e, "edge", EDGE_POS);
  build(best!.c, "corner", CORNER_POS);
  return out;
}
