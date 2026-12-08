"use client";
import { Twisty } from "@/components/cube/twisty";
import { stickeringFor } from "./case-view";
import { invertAlg } from "@/engines/cube-engine";
import { PllArrows, isPllStage } from "./pll-arrows";
import type { AlgorithmCase } from "@/data/algorithms";

/**
 * Small flat picture of a case: top-down for last-layer cases (what you see when it is on top), the cube net for F2L.
 * Drawn as 2D so dozens fit on a page without WebGL. Shown in your bottom colour orientation.
 */
export function CaseThumb({ c, setup: setupProp, className = "" }: { c: AlgorithmCase; setup?: string; className?: string }) {
  // last-layer cases: top-down view; F2L: the flat net of the whole cube (the pair is at front-right)
  const setup = setupProp ?? c.setup ?? invertAlg(c.algs[0]);
  const viz = c.stage === "f2l" || c.stage === "lbl" ? "2D" : "experimental-2D-LL";
  return (
    <div className={`relative aspect-square ${className}`} aria-hidden>
      <Twisty alg="" setup={setup} stickering={stickeringFor(c)} visualization={viz} controls={false} className="h-full w-full" />
      {isPllStage(c.stage) && <PllArrows setup={setup} />}
    </div>
  );
}
