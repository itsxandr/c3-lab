/**
 * Cross engine: optimal cross solver (IDA* over the 4 cross edges with pair pruning tables),
 * partial-cross solving for edge drills, cross-colour handling and plan checking.
 * Move tables are derived from cubing.js's own 3x3 definition, so they can't drift from the
 * cube engine. Everything here is pure and synchronous after `initCross()`.
 */
import { Alg } from "cubing/alg";
import { getKPuzzle } from "@/engines/cube-engine";

export const FACES = ["U", "D", "F", "B", "R", "L"] as const;
export const MOVES = FACES.flatMap((f) => [f, `${f}2`, `${f}'`]);
const OPPOSITE: Record<string, string> = { U: "D", D: "U", F: "B", B: "F", R: "L", L: "R" };
/** Cross edges are the D-layer edges in cubing.js's 3x3 numbering. */
export const CROSS_EDGES = [4, 5, 6, 7];

interface MoveTable {
  /** next[move][state] for a single edge state = position*2 + orientation */
  next: Int8Array[];
}

let table: MoveTable | null = null;
let pairPrune: Map<string, Int8Array> | null = null;

export async function initCross(): Promise<void> {
  if (table) return;
  const kp = await getKPuzzle();
  const next = MOVES.map((m) => {
    const t = kp.moveToTransformation(m).transformationData.EDGES;
    const arr = new Int8Array(24);
    for (let pos = 0; pos < 12; pos++) {
      const j = t.permutation.indexOf(pos);
      for (let o = 0; o < 2; o++) arr[pos * 2 + o] = j * 2 + ((o + t.orientationDelta[j]) % 2);
    }
    return arr;
  });
  table = { next };
  pairPrune = new Map();
}

function T(): MoveTable {
  if (!table) throw new Error("call initCross() first");
  return table;
}

/** Distance table for a pair of edges (a,b), indexed by sa*24+sb. */
function pairTable(a: number, b: number): Int8Array {
  const key = `${a},${b}`;
  const hit = pairPrune!.get(key);
  if (hit) return hit;
  const dist = new Int8Array(576).fill(-1);
  const start = a * 2 * 24 + b * 2;
  dist[start] = 0;
  let frontier = [start];
  for (let d = 0; frontier.length; d++) {
    const nf: number[] = [];
    for (const s of frontier) {
      const sa = Math.floor(s / 24);
      const sb = s % 24;
      for (const nx of T().next) {
        const n = nx[sa] * 24 + nx[sb];
        if (dist[n] === -1) {
          dist[n] = d + 1;
          nf.push(n);
        }
      }
    }
    frontier = nf;
  }
  pairPrune!.set(key, dist);
  return dist;
}

/** State of the given edges (home position index → current pos*2+ori) after applying an alg to solved. */
export function edgeStates(alg: string, edges = CROSS_EDGES): number[] {
  const idx = new Map(MOVES.map((m, i) => [m, i]));
  const st = edges.map((e) => e * 2);
  for (const m of expandMoves(alg)) {
    const i = idx.get(m);
    if (i === undefined) throw new Error(`Unsupported move for cross engine: ${m}`);
    for (let k = 0; k < st.length; k++) st[k] = T().next[i][st[k]];
  }
  return st;
}

/** Flatten an alg into outer face turns (U, U2, U' …). Throws on slices/rotations/wide moves. */
export function expandMoves(alg: string): string[] {
  const out: string[] = [];
  for (const node of new Alg(alg).experimentalLeafMoves()) {
    const fam = node.family;
    if (!(FACES as readonly string[]).includes(fam)) throw new Error(`Unsupported move for cross engine: ${node.toString()}`);
    const amt = ((node.amount % 4) + 4) % 4;
    if (amt === 1) out.push(fam);
    else if (amt === 2) out.push(`${fam}2`);
    else if (amt === 3) out.push(`${fam}'`);
  }
  return out;
}

function solvedFor(st: number[], edges: number[]) {
  return st.every((s, k) => s === edges[k] * 2);
}

/**
 * All optimal solutions (up to `limit`) that put `targets` (subset of edges) home, starting from
 * the edge states `st` of `edges`. Edges in `keep` must end solved too (preserving them).
 */
export function solveEdges(st: number[], edges: number[], targets: number[], opts: { maxDepth?: number; limit?: number } = {}): string[][] {
  const maxDepth = opts.maxDepth ?? 10;
  const limit = opts.limit ?? 6;
  const tIdx = targets.map((t) => edges.indexOf(t));
  const pairs: [number, number, Int8Array][] = [];
  for (let i = 0; i < tIdx.length; i++)
    for (let j = i + 1; j < tIdx.length; j++) pairs.push([tIdx[i], tIdx[j], pairTable(edges[tIdx[i]], edges[tIdx[j]])]);
  const singles = tIdx.map((i) => [i, pairTable(edges[i], edges[i] === 0 ? 1 : 0)] as const);
  const h = (s: number[]) => {
    let m = 0;
    for (const [a, b, tab] of pairs) m = Math.max(m, tab[s[a] * 24 + s[b]]);
    if (!pairs.length)
      for (const [a] of singles) {
        // single-edge distance via pair table with a dummy edge: take min over partner states
        const tab = singleTable(edges[a]);
        m = Math.max(m, tab[s[a]]);
      }
    return m;
  };
  const sols: string[][] = [];
  const path: number[] = [];
  const dfs = (s: number[], depth: number, lastFace: number): void => {
    if (sols.length >= limit) return;
    const hv = h(s);
    if (hv > depth) return;
    if (depth === 0) {
      if (tIdx.every((i) => s[i] === edges[i] * 2)) sols.push(path.map((p) => MOVES[p]));
      return;
    }
    for (let mi = 0; mi < MOVES.length; mi++) {
      const face = Math.floor(mi / 3);
      if (face === lastFace) continue;
      // canonical order for commuting opposite faces: only allow D after U (not U after D), etc.
      if (lastFace >= 0 && OPPOSITE[FACES[face]] === FACES[lastFace] && face < lastFace) continue;
      const nx = T().next[mi];
      const ns = s.map((x) => nx[x]);
      path.push(mi);
      dfs(ns, depth - 1, face);
      path.pop();
    }
  };
  for (let d = 0; d <= maxDepth && !sols.length; d++) dfs(st, d, -1);
  return sols;
}

const singleTables = new Map<number, Int8Array>();
function singleTable(e: number): Int8Array {
  const hit = singleTables.get(e);
  if (hit) return hit;
  const dist = new Int8Array(24).fill(-1);
  dist[e * 2] = 0;
  let frontier = [e * 2];
  for (let d = 0; frontier.length; d++) {
    const nf: number[] = [];
    for (const s of frontier)
      for (const nx of T().next) {
        if (dist[nx[s]] === -1) {
          dist[nx[s]] = d + 1;
          nf.push(nx[s]);
        }
      }
    frontier = nf;
  }
  singleTables.set(e, dist);
  return dist;
}

// ---------- colours ----------
export type CrossColor = "white" | "yellow" | "green" | "blue" | "red" | "orange";
export const COLORS: CrossColor[] = ["white", "yellow", "green", "blue", "red", "orange"];
/** Whole-cube rotation that brings the colour's centre to D (WCA orientation: white U, green F). */
export const ROTATION_FOR: Record<CrossColor, string> = { white: "x2", yellow: "", green: "x'", blue: "x", red: "z", orange: "z'" };
/** How face names change after that rotation: original face → face it is now called. */
const RELABEL: Record<CrossColor, Record<string, string>> = {
  white: { U: "D", D: "U", F: "B", B: "F", R: "R", L: "L" },
  yellow: { U: "U", D: "D", F: "F", B: "B", R: "R", L: "L" },
  green: { F: "D", U: "F", D: "B", B: "U", R: "R", L: "L" },
  blue: { B: "D", U: "B", D: "F", F: "U", R: "R", L: "L" },
  red: { R: "D", U: "R", D: "L", L: "U", F: "F", B: "B" },
  orange: { L: "D", U: "L", D: "R", R: "U", F: "F", B: "B" },
};

/** Rewrite a scramble (given in WCA orientation) as seen when holding `color` on the bottom. */
export function relabel(alg: string, color: CrossColor): string {
  return expandMoves(alg)
    .map((m) => RELABEL[color][m[0]] + m.slice(1))
    .join(" ");
}

export interface CrossAnalysis {
  color: CrossColor;
  optimal: number;
  solutions: string[];
}

/** Optimal cross length + solutions for one colour on a WCA-orientation scramble. */
export function analyseCross(scramble: string, color: CrossColor, limit = 4): CrossAnalysis {
  const st = edgeStates(relabel(scramble, color));
  const sols = solveEdges(st, CROSS_EDGES, CROSS_EDGES, { limit });
  return { color, optimal: sols[0]?.length ?? Infinity, solutions: sols.map((s) => s.join(" ")) };
}

export type PlanCheck = { valid: false; error: string } | { valid: true; solvesCross: boolean; length: number; optimal: number };

/** Check a user's planned cross (in the held frame, colour on bottom). */
export function checkPlan(scramble: string, color: CrossColor, plan: string): PlanCheck {
  let moves: string[];
  try {
    moves = expandMoves(plan);
  } catch (e) {
    return { valid: false, error: (e as Error).message.includes("Unsupported") ? "Use outer face turns only (U D F B R L with ' or 2)." : "That isn't valid notation." };
  }
  const st = edgeStates(`${relabel(scramble, color)} ${moves.join(" ")}`);
  const optimal = analyseCross(scramble, color, 1).optimal;
  return { valid: true, solvesCross: solvedFor(st, CROSS_EDGES), length: moves.length, optimal };
}

/** Which of the 4 cross edges are solved in a state. */
export function solvedEdges(st: number[]): number[] {
  return CROSS_EDGES.filter((e, k) => st[k] === e * 2);
}
