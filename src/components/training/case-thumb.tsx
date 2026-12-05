"use client";
import { Twisty } from "@/components/cube/twisty";
import { stickeringFor } from "./case-view";
import { invertAlg } from "@/engines/cube-engine";
import type { AlgorithmCase } from "@/data/algorithms";

/**
 * Small top-down picture of a last-layer case (what you see when it is on top), drawn as a flat 2D
 * view so dozens fit on a page without WebGL. Shown in your bottom colour orientation.
 */
export function CaseThumb({ c, className = "" }: { c: AlgorithmCase; className?: string }) {
  return (
    <div className={`aspect-square ${className}`} aria-hidden>
      <Twisty alg="" setup={c.setup ?? invertAlg(c.algs[0])} stickering={stickeringFor(c)} visualization="experimental-2D-LL" controls={false} className="h-full w-full" />
    </div>
  );
}
