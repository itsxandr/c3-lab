"use client";
import { useEffect, useState } from "react";
import { permutationArrows, type SwapArrow } from "@/engines/cube-engine/arrows";

/** Arrowhead polygon at `tip`, pointing away from `tail`. */
function head(tail: { x: number; y: number }, tip: { x: number; y: number }, size = 34) {
  const dx = tip.x - tail.x;
  const dy = tip.y - tail.y;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const bx = tip.x - ux * size;
  const by = tip.y - uy * size;
  const w = size * 0.62;
  return `${tip.x},${tip.y} ${bx - uy * w},${by + ux * w} ${bx + uy * w},${by - ux * w}`;
}

/** Shorten a segment so the arrow tips sit inside the stickers instead of on their centres. */
function trimmed(a: SwapArrow) {
  const dx = a.to.x - a.from.x;
  const dy = a.to.y - a.from.y;
  const len = Math.hypot(dx, dy) || 1;
  const pad = 10;
  return {
    from: { x: a.from.x + (dx / len) * pad, y: a.from.y + (dy / len) * pad },
    to: { x: a.to.x - (dx / len) * pad, y: a.to.y - (dy / len) * pad },
  };
}

/**
 * Swap arrows for a PLL case, drawn over cubing's top-down last-layer picture (same viewBox).
 * Two heads = swap two pieces; one head = a piece travels to the slot it points at (3-cycles).
 */
export function PllArrows({ setup, className = "" }: { setup: string; className?: string }) {
  const [arrows, setArrows] = useState<SwapArrow[]>([]);
  useEffect(() => {
    let live = true;
    permutationArrows(setup).then((a) => live && setArrows(a));
    return () => {
      live = false;
    };
  }, [setup]);
  return (
    <svg viewBox="-16 -16 288 288" className={`pointer-events-none absolute inset-0 h-full w-full ${className}`} aria-hidden data-testid="pll-arrows">
      {arrows.map((a, i) => {
        const t = trimmed(a);
        const heads = [head(t.from, t.to), ...(a.both ? [head(t.to, t.from)] : [])];
        return (
          <g key={i} data-kind={a.kind} data-both={a.both ? "1" : "0"}>
            {/* white halo under a dark core so the arrow reads on any sticker colour */}
            <line x1={t.from.x} y1={t.from.y} x2={t.to.x} y2={t.to.y} stroke="#fff" strokeWidth={22} strokeLinecap="round" />
            {heads.map((h, j) => (
              <polygon key={`h${j}`} points={h} fill="#fff" stroke="#fff" strokeWidth={14} strokeLinejoin="round" />
            ))}
            <line x1={t.from.x} y1={t.from.y} x2={t.to.x} y2={t.to.y} stroke="#111" strokeWidth={10} strokeLinecap="round" />
            {heads.map((h, j) => (
              <polygon key={`c${j}`} points={h} fill="#111" />
            ))}
          </g>
        );
      })}
    </svg>
  );
}

export const isPllStage = (stage: string) => stage === "pll" || stage === "2lk-pll";
