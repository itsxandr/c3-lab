/**
 * Training (case) scrambles: produce a face-turn-only scramble that sets up a specific case,
 * by solving the case state with cubing.js's 3x3 solver and inverting the solution.
 * Uses the search worker, so call it from Node / the server route only.
 */
import { Alg } from "cubing/alg";
import { ALL_CASES } from "@/data/algorithms";
import { invertAlg, normalizeOrientation, patternFrom } from "@/engines/cube-engine";

const AUFS = ["", "U", "U2", "U'"];
const pick = <T,>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)];

export interface CaseScramble {
  caseId: string;
  scramble: string;
  /** raw setup (may include rotations / slice moves); for display/debug only */
  setup: string;
}

export async function caseScramble(caseId: string): Promise<CaseScramble> {
  const c = ALL_CASES.find((x) => x.id === caseId);
  if (!c) throw new Error(`Unknown case ${caseId}`);
  // random angle (pre-AUF) and random final AUF so the case isn't always seen from the same side
  const setup = `${pick(AUFS)} ${c.setup ?? invertAlg(c.algs[0])} ${pick(AUFS)}`.trim();
  const state = normalizeOrientation(await patternFrom(setup));
  const { experimentalSolve3x3x3IgnoringCenters } = await import("cubing/search");
  const solution = await experimentalSolve3x3x3IgnoringCenters(state);
  return { caseId, scramble: new Alg(solution).invert().toString().replace(/2'/g, "2"), setup };
}
