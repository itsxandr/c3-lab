/**
 * Checks whether an arbitrary user-typed algorithm solves a given training case.
 * Accepts ANY correct algorithm (not just the stored one), because the check is done on cube
 * state. A pre-AUF (turning U before starting) and a final AUF are always allowed.
 */
import { Alg } from "cubing/alg";
import type { KPattern } from "cubing/kpuzzle";
import { getLayerInfo, isF2LSolved, isSolvedModAUF, lastLayerProfile, normalizeOrientation, patternFrom } from "./index";

export type CaseGoal =
  | "solve" // full cube solved (PLL, 2-look PLL edges, …)
  | "orient-all" // F2L + whole last layer oriented (OLL, OCLL)
  | "orient-edges" // F2L + LL edges oriented (2-look OLL step 1)
  | "permute-corners" // F2L + LL oriented + corners in place mod AUF (2-look PLL step 1)
  | "f2l"; // first two layers solved

const AUFS = ["", "U", "U2", "U'"];

async function goalReached(goal: CaseGoal, p: KPattern): Promise<boolean> {
  if (goal === "solve") return isSolvedModAUF(p);
  if (!(await isF2LSolved(p))) return false;
  if (goal === "f2l") return true;
  const prof = await lastLayerProfile(p);
  if (goal === "orient-edges") return prof.misorientedEdges === 0;
  if (prof.misorientedEdges + prof.misorientedCorners !== 0) return false;
  if (goal === "orient-all") return true;
  // permute-corners: some AUF puts every LL corner home
  const L = await getLayerInfo();
  const n = normalizeOrientation(p);
  for (const a of AUFS) {
    const q = a ? n.applyAlg(new Alg(a)) : n;
    if (L.uCorners.every((i) => q.patternData.CORNERS.pieces[i] === i)) return true;
  }
  return false;
}

export function goalForCase(stage: string, group?: string): CaseGoal {
  if (stage === "pll") return "solve";
  if (stage === "oll") return "orient-all";
  if (stage === "f2l") return "f2l";
  if (stage === "2lk-oll") return group === "Edges" ? "orient-edges" : "orient-all";
  if (stage === "2lk-pll") return group === "Corners" ? "permute-corners" : "solve";
  return "solve";
}

export type AlgCheck = { ok: true } | { ok: false; reason: "invalid-notation" | "wrong-result" };

/** Does `userAlg` (with any pre-AUF) reach the case's goal from `caseSetup`? */
export async function checkCaseAlg(caseSetup: string, userAlg: string, goal: CaseGoal): Promise<AlgCheck> {
  let alg: Alg;
  try {
    alg = new Alg(userAlg.trim());
  } catch {
    return { ok: false, reason: "invalid-notation" };
  }
  if (!alg.toString().trim()) return { ok: false, reason: "invalid-notation" };
  const start = await patternFrom(caseSetup);
  try {
    start.applyAlg(alg);
  } catch {
    return { ok: false, reason: "invalid-notation" };
  }
  for (const pre of AUFS) {
    const s = pre ? start.applyAlg(new Alg(pre)) : start;
    if (await goalReached(goal, s.applyAlg(alg))) return { ok: true };
  }
  return { ok: false, reason: "wrong-result" };
}
