/**
 * Cube engine: the single source of truth for 3x3 cube state.
 * All logic goes through cubing.js (KPuzzle / KPattern). Never approximate visually.
 */
import { Alg } from "cubing/alg";
import type { KPattern, KPuzzle } from "cubing/kpuzzle";
import { cube3x3x3 } from "cubing/puzzles";

let kpuzzlePromise: Promise<KPuzzle> | null = null;
export function getKPuzzle(): Promise<KPuzzle> {
  kpuzzlePromise ??= cube3x3x3.kpuzzle();
  return kpuzzlePromise;
}

export function parseAlg(notation: string): Alg {
  return new Alg(notation);
}

export function invertAlg(notation: string): string {
  return new Alg(notation).invert().toString();
}

/** All 24 whole-cube orientations, used to normalise algs containing rotations / slice moves. */
export const ROTATIONS: string[] = (() => {
  const a = ["", "y", "y2", "y'"];
  const b = ["", "x", "x2", "x'", "z", "z'"];
  return b.flatMap((p) => a.map((q) => `${p} ${q}`.trim()));
})();

export async function patternFrom(notation: string, start?: KPattern): Promise<KPattern> {
  const kp = await getKPuzzle();
  return (start ?? kp.defaultPattern()).applyAlg(new Alg(notation));
}

function centersHome(p: KPattern): boolean {
  return p.patternData.CENTERS.pieces.every((v, i) => v === i);
}

/** Re-orient the whole cube so centres are home (needed after M/E/S, wide moves, rotations). */
export function normalizeOrientation(p: KPattern): KPattern {
  for (const r of ROTATIONS) {
    const q = r ? p.applyAlg(new Alg(r)) : p;
    if (centersHome(q)) return q;
  }
  throw new Error("Could not normalise cube orientation");
}

export function isSolved(p: KPattern): boolean {
  return p.experimentalIsSolved({ ignorePuzzleOrientation: true, ignoreCenterOrientation: true });
}

const AUFS = ["", "U", "U2", "U'"];

/** Solved, allowing a final U-face adjustment. */
export function isSolvedModAUF(p: KPattern): boolean {
  const n = normalizeOrientation(p);
  return AUFS.some((a) => isSolved(a ? n.applyAlg(new Alg(a)) : n));
}

// --- Piece-layer bookkeeping, derived from cubing.js itself (not hard-coded) ---
export interface LayerInfo {
  uEdges: number[];
  uCorners: number[];
  f2lEdges: number[];
  f2lCorners: number[];
}
let layerInfo: LayerInfo | null = null;
export async function getLayerInfo(): Promise<LayerInfo> {
  if (layerInfo) return layerInfo;
  const kp = await getKPuzzle();
  const u = kp.defaultPattern().applyAlg(new Alg("U"));
  const moved = (orbit: "EDGES" | "CORNERS") =>
    u.patternData[orbit].pieces.map((v, i) => (v !== i ? i : -1)).filter((i) => i >= 0);
  const uEdges = moved("EDGES");
  const uCorners = moved("CORNERS");
  layerInfo = {
    uEdges,
    uCorners,
    f2lEdges: [...Array(12).keys()].filter((i) => !uEdges.includes(i)),
    f2lCorners: [...Array(8).keys()].filter((i) => !uCorners.includes(i)),
  };
  return layerInfo;
}

function piecesHome(p: KPattern, orbit: "EDGES" | "CORNERS", idx: number[]): boolean {
  const o = p.patternData[orbit];
  return idx.every((i) => o.pieces[i] === i && o.orientation[i] === 0);
}

/** First two layers (cross + 4 pairs) solved, after normalising orientation. */
export async function isF2LSolved(p: KPattern): Promise<boolean> {
  const L = await getLayerInfo();
  const n = normalizeOrientation(p);
  return piecesHome(n, "EDGES", L.f2lEdges) && piecesHome(n, "CORNERS", L.f2lCorners);
}

/** First layer (cross + the four bottom corners) solved, after normalising orientation. */
export async function isFirstLayerSolved(p: KPattern): Promise<boolean> {
  const kp = await getKPuzzle();
  const d = kp.defaultPattern().applyAlg(new Alg("D"));
  const moved = (o: "EDGES" | "CORNERS") => d.patternData[o].pieces.map((v, i) => (v !== i ? i : -1)).filter((i) => i >= 0);
  const n = normalizeOrientation(p);
  return piecesHome(n, "EDGES", moved("EDGES")) && piecesHome(n, "CORNERS", moved("CORNERS"));
}

/** Cross (D-layer edges) solved, after normalising orientation. */
export async function isCrossSolved(p: KPattern): Promise<boolean> {
  const kp = await getKPuzzle();
  const d = kp.defaultPattern().applyAlg(new Alg("D"));
  const dEdges = d.patternData.EDGES.pieces.map((v, i) => (v !== i ? i : -1)).filter((i) => i >= 0);
  return piecesHome(normalizeOrientation(p), "EDGES", dEdges);
}

export interface LastLayerProfile {
  misorientedEdges: number;
  misorientedCorners: number;
  /** Last-layer pieces not in their home slot (orientation ignored). */
  displacedEdges: number;
  displacedCorners: number;
}

export async function lastLayerProfile(p: KPattern): Promise<LastLayerProfile> {
  const L = await getLayerInfo();
  const n = normalizeOrientation(p);
  const E = n.patternData.EDGES;
  const C = n.patternData.CORNERS;
  return {
    misorientedEdges: L.uEdges.filter((i) => E.orientation[i] !== 0).length,
    misorientedCorners: L.uCorners.filter((i) => C.orientation[i] !== 0).length,
    displacedEdges: L.uEdges.filter((i) => E.pieces[i] !== i).length,
    displacedCorners: L.uCorners.filter((i) => C.pieces[i] !== i).length,
  };
}

/**
 * The full validation pipeline from the plan:
 * known state -> setup -> case -> algorithm -> computed result -> verify.
 */
export async function runCase(setup: string, alg: string) {
  const caseState = await patternFrom(setup);
  const result = caseState.applyAlg(new Alg(alg));
  return { caseState, result };
}

/** Cycle lengths (>1) of last-layer pieces, e.g. corners [3] for an A-perm. Mod AUF: caller picks AUF. */
export async function lastLayerCycles(p: KPattern): Promise<{ edges: number[]; corners: number[] }> {
  const L = await getLayerInfo();
  const n = normalizeOrientation(p);
  const cycles = (perm: number[], idx: number[]) => {
    const seen = new Set<number>();
    const out: number[] = [];
    for (const s of idx) {
      if (seen.has(s)) continue;
      let len = 0;
      let c = s;
      while (!seen.has(c)) {
        seen.add(c);
        c = perm[c];
        len++;
      }
      if (len > 1) out.push(len);
    }
    return out.sort();
  };
  return {
    edges: cycles(n.patternData.EDGES.pieces, L.uEdges),
    corners: cycles(n.patternData.CORNERS.pieces, L.uCorners),
  };
}

/** Signature of a last-layer case that is invariant under pre-/post-AUF, for distinctness checks. */
export async function caseSignatureModAUF(p: KPattern): Promise<string> {
  const n = normalizeOrientation(p);
  const sigs: string[] = [];
  for (const pre of AUFS) for (const post of AUFS) sigs.push(signatureOf(conjugate(n, pre, post)));
  return sigs.sort()[0];
}

function invertSafe(a: string) {
  return a ? new Alg(a).invert().toString() : "";
}

/** View the case from a different U-angle (pre) and with an extra AUF (post). */
function conjugate(n: KPattern, pre: string, post: string): KPattern {
  // pattern state as seen after rotating the viewpoint by y-moves equivalent: U' . X . U on the LL
  const kpuzzle = n.kpuzzle;
  let q = kpuzzle.defaultPattern();
  if (pre) q = q.applyAlg(new Alg(invertSafe(pre)));
  q = q.applyTransformation(n.experimentalToTransformation()!);
  if (pre) q = q.applyAlg(new Alg(pre));
  if (post) q = q.applyAlg(new Alg(post));
  return q;
}

function signatureOf(p: KPattern): string {
  const d = p.patternData;
  return JSON.stringify([d.EDGES.pieces, d.EDGES.orientation, d.CORNERS.pieces, d.CORNERS.orientation]);
}

/** Flat list of animated leaves (moves) in an alg, in play order: what the 3D player steps through. */
export function algLeaves(notation: string): string[] {
  return [...parseAlg(notation).experimentalExpand()].map((l) => l.toString());
}

/** Pattern after the setup plus the first `k` leaves of `alg`. Used to keep notation highlighting
 *  and the 3D state in sync, and to test that stepping lands on the same state as the full alg. */
export async function patternAtStep(setup: string, alg: string, k: number): Promise<KPattern> {
  const leaves = algLeaves(alg).slice(0, Math.max(0, k));
  return (await patternFrom(setup)).applyAlg(leaves.join(" "));
}

/** Validate free-form notation for the 3D Lab: returns null when OK, otherwise a message. */
export function notationError(notation: string): string | null {
  try {
    parseAlg(notation);
    return null;
  } catch (e) {
    return e instanceof Error ? e.message : "Invalid notation";
  }
}

const FR_EDGE = 8; // cubing edge index of FR
const DFR_CORNER = 4; // cubing corner index of DFR

/**
 * Class of an F2L case for the FR slot, up to U-turns (AUF), or null when the cross or another
 * slot is not intact (i.e. the state is not a single-slot F2L case). "solved" if the pair is home.
 * Class string: `<corner position>:<twist>/<edge position>:<flip>` of the DFR corner and FR edge.
 */
export async function f2lPairClass(p: KPattern): Promise<string | null> {
  const L = await getLayerInfo();
  const n = normalizeOrientation(p);
  const edgesOk = piecesHome(n, "EDGES", L.f2lEdges.filter((i) => i !== FR_EDGE));
  const cornersOk = piecesHome(n, "CORNERS", L.f2lCorners.filter((i) => i !== DFR_CORNER));
  if (!edgesOk || !cornersOk) return null;
  const sigs: string[] = [];
  for (const auf of ["", "U", "U2", "U'"]) {
    const q = auf ? n.applyAlg(auf) : n;
    const E = q.patternData.EDGES;
    const C = q.patternData.CORNERS;
    const ep = E.pieces.indexOf(FR_EDGE);
    const cp = C.pieces.indexOf(DFR_CORNER);
    sigs.push(`${cp}:${C.orientation[cp]}/${ep}:${E.orientation[ep]}`);
  }
  if (sigs[0] === `${DFR_CORNER}:0/${FR_EDGE}:0`) return "solved";
  return sigs.sort()[0];
}
