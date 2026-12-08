import { z } from "zod";

export const Stage = z.enum(["cross", "lbl", "f2l", "oll", "pll", "2lk-oll", "2lk-pll"]);
export type Stage = z.infer<typeof Stage>;

/**
 * verification:
 *  - "unverified": entered, not yet machine-checked
 *  - "machine-validated": passed automated cube-state tests (correct effect, solves its case)
 *  - "verified": machine-validated AND case name/recognition cross-checked by a human against a source
 */
export const Verification = z.enum(["unverified", "machine-validated", "verified"]);

export const AlgorithmCase = z.object({
  id: z.string(),
  stage: Stage,
  name: z.string(),
  group: z.string().optional(),
  /** Preferred algorithm (index 0) plus alternatives. */
  algs: z.array(z.string()).min(1),
  /** Setup from a solved cube that produces this case. Defaults to inverse of algs[0]. */
  setup: z.string().optional(),
  recognition: z.string().optional(),
  difficulty: z.enum(["beginner", "intermediate", "advanced"]),
  /** Structural expectation, checked by tests. */
  expect: z
    .object({
      edgeCycles: z.array(z.number()).optional(),
      cornerCycles: z.array(z.number()).optional(),
      misorientedEdges: z.number().optional(),
      misorientedCorners: z.number().optional(),
    })
    .optional(),
  source: z.string(),
  verification: Verification,
});
export type AlgorithmCase = z.infer<typeof AlgorithmCase>;
