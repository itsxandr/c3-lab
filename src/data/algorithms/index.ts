import { PLL } from "./pll";
import { TWO_LOOK_OLL, TWO_LOOK_PLL } from "./two-look";
export * from "./schema";
export { PLL, TWO_LOOK_OLL, TWO_LOOK_PLL };
export const ALL_CASES = [...TWO_LOOK_OLL, ...TWO_LOOK_PLL, ...PLL];

export const ALL_SETS = [
  { id: "2lk-oll", label: "2-Look OLL", cases: TWO_LOOK_OLL },
  { id: "2lk-pll", label: "2-Look PLL", cases: TWO_LOOK_PLL },
  { id: "pll", label: "Full PLL", cases: PLL },
];
