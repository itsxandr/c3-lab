/**
 * Checks whether an arbitrary user-typed algorithm solves a given training case.
 * Accepts ANY correct algorithm (not just the stored one), because the check is done on cube
 * state. A pre-AUF (turning U before starting) and a final AUF are always allowed.
 */
import { Alg } from "cubing/alg";
import type { KPattern } from "cubing/kpuzzle";
import { getLayerInfo, isF2LSolved, isFirstLayerSolved, isSolvedModAUF, lastLayerProfile, normalizeOrientation, patternFrom } from "./index";

export type CaseGoal =
  | "solve" // full cube solved (PLL, 2-look PLL edges, …)
  | "orient-all" // F2L + whole last layer oriented (OLL, OCLL)
  | "orient-edges" // F2L + LL edges oriented (2-look OLL step 1)
  | "permute-corners" // F2L + LL oriented + corners in place mod AUF (2-look PLL step 1)
  | "f2l" // first two layers solved
  | "first-layer"; // cross + bottom corners solved (beginner's method step 2)

const AUFS = ["", "U", "U2", "U'"];

async function goalReached(goal: CaseGoal, p: KPattern): Promise<boolean> {
  if (goal === "solve") return isSolvedModAUF(p);
  if (goal === "first-layer") return isFirstLayerSolved(p);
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
  if (stage === "lbl") return group === "First-layer corners" ? "first-layer" : "f2l";
  if (stage === "2lk-oll") return group === "Edges" ? "orient-edges" : "orient-all";
  if (stage === "2lk-pll") return group === "Corners" ? "permute-corners" : "solve";
  return "solve";
}

export type AlgCheck =
  | { ok: true; alg: string }
  | { ok: false; reason: "invalid-notation"; alg: string }
  | { ok: false; reason: "wrong-result"; alg: string; miss: string };

/**
 * Turns what people actually type into cubing.js notation: typographic primes (’ ′ ´ `), commas,
 * non-breaking spaces, superscript 2 and moves written without spaces ("RU2R'") all count.
 */
export function normalizeNotation(input: string): string {
  return input
    .replace(/[\u2018\u2019\u2032\u00b4\u02bc`]/g, "'")
    .replace(/\u00b2/g, "2")
    .replace(/[,;]/g, (sep, at: number, all: string) => (inBrackets(all, at) ? sep : " ")) // keep [A, B] / [A: B]
    .replace(/([RLUDFBMESrludfbxyz])/g, " $1")
    .replace(/\s+/g, " ")
    .replace(/([([]) /g, "$1")
    .trim();
}

/** Is position `at` inside [...] (commutator / conjugate notation)? */
function inBrackets(s: string, at: number): boolean {
  let depth = 0;
  for (let i = 0; i < at; i++) depth += s[i] === "[" ? 1 : s[i] === "]" ? -1 : 0;
  return depth > 0;
}

/** What is still wrong after the user's moves, in words (the closest pre-AUF is used). */
async function describeMiss(goal: CaseGoal, p: KPattern): Promise<{ score: number; text: string }> {
  if (goal === "solve" && isSolvedModAUF(p)) return { score: 0, text: "" };
  if (goal === "first-layer") return (await isFirstLayerSolved(p)) ? { score: 0, text: "" } : { score: 100, text: "The bottom layer (cross and corners) still isn't complete." };
  if (!(await isF2LSolved(p))) return { score: 100, text: "Your moves break the first two layers." };
  if (goal === "f2l") return { score: 0, text: "" };
  const prof = await lastLayerProfile(p);
  const edges = prof.misorientedEdges;
  const corners = prof.misorientedCorners;
  if (goal === "orient-edges" || edges + corners > 0) {
    const bad = goal === "orient-edges" ? edges : edges + corners;
    const parts = [edges && `${edges} edge${edges > 1 ? "s" : ""}`, goal !== "orient-edges" && corners && `${corners} corner${corners > 1 ? "s" : ""}`].filter(Boolean);
    return { score: 10 + bad, text: `F2L stays intact, but ${parts.join(" and ")} on top ${bad > 1 ? "are" : "is"} still not facing up.` };
  }
  if (goal === "permute-corners") return { score: 5, text: "The top is oriented, but the corners still aren't in place." };
  return { score: 5, text: "The top is oriented, but the last layer isn't solved." };
}

/** Does `userAlg` (with any pre-AUF) reach the case's goal from `caseSetup`? */
export async function checkCaseAlg(caseSetup: string, userAlg: string, goal: CaseGoal): Promise<AlgCheck> {
  const text = normalizeNotation(userAlg);
  let alg: Alg;
  try {
    alg = new Alg(text);
  } catch {
    return { ok: false, reason: "invalid-notation", alg: userAlg.trim() };
  }
  if (!alg.toString().trim()) return { ok: false, reason: "invalid-notation", alg: userAlg.trim() };
  const start = await patternFrom(caseSetup);
  try {
    start.applyAlg(alg);
  } catch {
    return { ok: false, reason: "invalid-notation", alg: userAlg.trim() };
  }
  let best = { score: Infinity, text: "" };
  for (const pre of AUFS) {
    const s = pre ? start.applyAlg(new Alg(pre)) : start;
    const end = s.applyAlg(alg);
    if (await goalReached(goal, end)) return { ok: true, alg: alg.toString() };
    const m = await describeMiss(goal, end);
    if (m.score < best.score) best = m;
  }
  return { ok: false, reason: "wrong-result", alg: alg.toString(), miss: best.text };
}
