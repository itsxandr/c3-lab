import { PLL } from "./pll";
import { OLL } from "./oll";
import { F2L } from "./f2l";
import { TWO_LOOK_OLL, TWO_LOOK_PLL } from "./two-look";
import { BEGINNER_F2L } from "./beginner";
export * from "./schema";
export { PLL, OLL, F2L, TWO_LOOK_OLL, TWO_LOOK_PLL, BEGINNER_F2L };
export const ALL_CASES = [...BEGINNER_F2L, ...TWO_LOOK_OLL, ...TWO_LOOK_PLL, ...PLL, ...OLL, ...F2L];

export const ALL_SETS = [
  { id: "lbl", label: "Beginner's first two layers", cases: BEGINNER_F2L },
  { id: "2lk-oll", label: "2-Look OLL", cases: TWO_LOOK_OLL },
  { id: "2lk-pll", label: "2-Look PLL", cases: TWO_LOOK_PLL },
  { id: "pll", label: "Full PLL", cases: PLL },
  { id: "oll", label: "Full OLL", cases: OLL },
  { id: "f2l", label: "F2L", cases: F2L },
];
