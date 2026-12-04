import type { AlgorithmCase } from "./schema";

const SRC = "Standard community algorithms (speedsolving.com wiki / common CFOP sheets)";
const base = { stage: "pll" as const, source: SRC, verification: "machine-validated" as const };

// expect: edge / corner cycle structure of the permutation (validated in tests/pll.test.ts).
export const PLL: AlgorithmCase[] = [
  { ...base, id: "pll-aa", name: "Aa", group: "Corners only", difficulty: "beginner", algs: ["x R' U R' D2 R U' R' D2 R2 x'"], expect: { edgeCycles: [], cornerCycles: [3] } },
  { ...base, id: "pll-ab", name: "Ab", group: "Corners only", difficulty: "beginner", algs: ["x R2 D2 R U R' D2 R U' R x'"], expect: { edgeCycles: [], cornerCycles: [3] } },
  { ...base, id: "pll-e", name: "E", group: "Corners only", difficulty: "intermediate", algs: ["x' R U' R' D R U R' D' R U R' D R U' R' D' x"], expect: { edgeCycles: [], cornerCycles: [2, 2] } },
  { ...base, id: "pll-ua", name: "Ua", group: "Edges only", difficulty: "beginner", algs: ["M2 U M U2 M' U M2", "R U' R U R U R U' R' U' R2"], expect: { edgeCycles: [3], cornerCycles: [] } },
  { ...base, id: "pll-ub", name: "Ub", group: "Edges only", difficulty: "beginner", algs: ["M2 U' M U2 M' U' M2", "R2 U R U R' U' R' U' R' U R'"], expect: { edgeCycles: [3], cornerCycles: [] } },
  { ...base, id: "pll-h", name: "H", group: "Edges only", difficulty: "beginner", algs: ["M2 U M2 U2 M2 U M2"], expect: { edgeCycles: [2, 2], cornerCycles: [] } },
  { ...base, id: "pll-z", name: "Z", group: "Edges only", difficulty: "beginner", algs: ["M' U M2 U M2 U M' U2 M2"], expect: { edgeCycles: [2, 2], cornerCycles: [] } },
  { ...base, id: "pll-t", name: "T", group: "Adjacent swap", difficulty: "beginner", recognition: "Headlights on one side, bar on the opposite; adjacent corner swap.", algs: ["R U R' U' R' F R2 U' R' U' R U R' F'"], expect: { edgeCycles: [2], cornerCycles: [2] } },
  { ...base, id: "pll-ja", name: "Ja", group: "Adjacent swap", difficulty: "intermediate", algs: ["x R2 F R F' R U2 r' U r U2 x'", "R' U L' U2 R U' R' U2 R L"], expect: { edgeCycles: [2], cornerCycles: [2] } },
  { ...base, id: "pll-jb", name: "Jb", group: "Adjacent swap", difficulty: "beginner", algs: ["R U R' F' R U R' U' R' F R2 U' R'"], expect: { edgeCycles: [2], cornerCycles: [2] } },
  { ...base, id: "pll-f", name: "F", group: "Adjacent swap", difficulty: "intermediate", algs: ["R' U' F' R U R' U' R' F R2 U' R' U' R U R' U R"], expect: { edgeCycles: [2], cornerCycles: [2] } },
  { ...base, id: "pll-ra", name: "Ra", group: "Adjacent swap", difficulty: "intermediate", algs: ["R U' R' U' R U R D R' U' R D' R' U2 R'"], expect: { edgeCycles: [2], cornerCycles: [2] } },
  { ...base, id: "pll-rb", name: "Rb", group: "Adjacent swap", difficulty: "intermediate", algs: ["R2 F R U R U' R' F' R U2 R' U2 R"], expect: { edgeCycles: [2], cornerCycles: [2] } },
  { ...base, id: "pll-v", name: "V", group: "Diagonal swap", difficulty: "intermediate", algs: ["R' U R' U' y R' F' R2 U' R' U R' F R F"], expect: { edgeCycles: [2], cornerCycles: [2] } },
  { ...base, id: "pll-y", name: "Y", group: "Diagonal swap", difficulty: "intermediate", algs: ["F R U' R' U' R U R' F' R U R' U' R' F R F'"], expect: { edgeCycles: [2], cornerCycles: [2] } },
  { ...base, id: "pll-na", name: "Na", group: "Diagonal swap", difficulty: "advanced", algs: ["R U R' U R U R' F' R U R' U' R' F R2 U' R' U2 R U' R'"], expect: { edgeCycles: [2], cornerCycles: [2] } },
  { ...base, id: "pll-nb", name: "Nb", group: "Diagonal swap", difficulty: "advanced", algs: ["R' U R U' R' F' U' F R U R' F R' F' R U' R"], expect: { edgeCycles: [2], cornerCycles: [2] } },
  { ...base, id: "pll-ga", name: "Ga", group: "G perms", difficulty: "advanced", algs: ["R2 U R' U R' U' R U' R2 U' D R' U R D'"], expect: { edgeCycles: [3], cornerCycles: [3] } },
  { ...base, id: "pll-gb", name: "Gb", group: "G perms", difficulty: "advanced", algs: ["R' U' R U D' R2 U R' U R U' R U' R2 D"], expect: { edgeCycles: [3], cornerCycles: [3] } },
  { ...base, id: "pll-gc", name: "Gc", group: "G perms", difficulty: "advanced", algs: ["R2 U' R U' R U R' U R2 U D' R U' R' D"], expect: { edgeCycles: [3], cornerCycles: [3] } },
  { ...base, id: "pll-gd", name: "Gd", group: "G perms", difficulty: "advanced", algs: ["R U R' U' D R2 U' R U' R' U R' U R2 D'"], expect: { edgeCycles: [3], cornerCycles: [3] } },
];
