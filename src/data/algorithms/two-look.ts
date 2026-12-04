import type { AlgorithmCase } from "./schema";

const SRC = "Standard 2-look OLL / PLL beginner algorithms";
const oll = { stage: "2lk-oll" as const, source: SRC, verification: "machine-validated" as const, difficulty: "beginner" as const };
const pll = { stage: "2lk-pll" as const, source: SRC, verification: "machine-validated" as const, difficulty: "beginner" as const };

export const TWO_LOOK_OLL: AlgorithmCase[] = [
  // Step 1: orient edges (cross on top). Corners may be anything; tests check edges only.
  { ...oll, id: "2oll-dot", name: "Dot", group: "Edges", algs: ["F R U R' U' F' f R U R' U' f'"], expect: { misorientedEdges: 4 } },
  { ...oll, id: "2oll-line", name: "Line", group: "Edges", algs: ["F R U R' U' F'"], expect: { misorientedEdges: 2 } },
  { ...oll, id: "2oll-l", name: "L shape", group: "Edges", algs: ["f R U R' U' f'"], expect: { misorientedEdges: 2 } },
  // Step 2: orient corners (OCLL), edges already oriented.
  { ...oll, id: "2oll-sune", name: "Sune", group: "Corners", algs: ["R U R' U R U2 R'"], expect: { misorientedEdges: 0, misorientedCorners: 3 } },
  { ...oll, id: "2oll-antisune", name: "Antisune", group: "Corners", algs: ["R U2 R' U' R U' R'"], expect: { misorientedEdges: 0, misorientedCorners: 3 } },
  { ...oll, id: "2oll-h", name: "H", group: "Corners", algs: ["R U R' U R U' R' U R U2 R'"], expect: { misorientedEdges: 0, misorientedCorners: 4 } },
  { ...oll, id: "2oll-pi", name: "Pi", group: "Corners", algs: ["R U2 R2 U' R2 U' R2 U2 R"], expect: { misorientedEdges: 0, misorientedCorners: 4 } },
  { ...oll, id: "2oll-headlights", name: "Headlights (U)", group: "Corners", algs: ["R2 D R' U2 R D' R' U2 R'"], expect: { misorientedEdges: 0, misorientedCorners: 2 } },
  { ...oll, id: "2oll-t", name: "T", group: "Corners", algs: ["r U R' U' r' F R F'"], expect: { misorientedEdges: 0, misorientedCorners: 2 } },
  { ...oll, id: "2oll-bowtie", name: "Bowtie (L)", group: "Corners", algs: ["F' r U R' U' r' F R"], expect: { misorientedEdges: 0, misorientedCorners: 2 } },
];

export const TWO_LOOK_PLL: AlgorithmCase[] = [
  // Step 1: permute corners.
  { ...pll, id: "2pll-headlights", name: "Headlights (adjacent swap)", group: "Corners", algs: ["R U R' U' R' F R2 U' R' U' R U R' F'"], expect: { cornerCycles: [2] } },
  { ...pll, id: "2pll-diagonal", name: "Diagonal swap", group: "Corners", algs: ["F R U' R' U' R U R' F' R U R' U' R' F R F'"], expect: { cornerCycles: [2] } },
  // Step 2: permute edges.
  { ...pll, id: "2pll-ua", name: "Ua", group: "Edges", algs: ["M2 U M U2 M' U M2"], expect: { edgeCycles: [3], cornerCycles: [] } },
  { ...pll, id: "2pll-ub", name: "Ub", group: "Edges", algs: ["M2 U' M U2 M' U' M2"], expect: { edgeCycles: [3], cornerCycles: [] } },
  { ...pll, id: "2pll-h", name: "H", group: "Edges", algs: ["M2 U M2 U2 M2 U M2"], expect: { edgeCycles: [2, 2], cornerCycles: [] } },
  { ...pll, id: "2pll-z", name: "Z", group: "Edges", algs: ["M' U M2 U M2 U M' U2 M2"], expect: { edgeCycles: [2, 2], cornerCycles: [] } },
];
