"use client";
import { Twisty } from "@/components/cube/twisty";
import type { AlgorithmCase } from "@/data/algorithms";

const STICKER: Record<string, string> = { pll: "PLL", "2lk-pll": "PLL", oll: "OLL", "2lk-oll": "OLL", f2l: "F2L", cross: "Cross" };

export function stickeringFor(c: AlgorithmCase) {
  if (c.stage === "2lk-oll" && c.group === "Edges") return "EOLL";
  if (c.stage === "2lk-oll") return "OCLL";
  if (c.stage === "2lk-pll" && c.group === "Corners") return "CPLL";
  if (c.stage === "2lk-pll") return "EPLL";
  return STICKER[c.stage] ?? "full";
}

/** Static view of a case (no animation): the cube after the setup. */
export function CaseView({ c, setup, alg = "", controls = false, tempo = 1, className = "" }: { c: AlgorithmCase; setup: string; alg?: string; controls?: boolean; tempo?: number; className?: string }) {
  return (
    <div className={`aspect-square rounded-2xl border border-line bg-card ${className}`}>
      <Twisty alg={alg} setup={setup} stickering={stickeringFor(c)} controls={controls} tempoScale={tempo} className="h-full w-full" />
    </div>
  );
}
