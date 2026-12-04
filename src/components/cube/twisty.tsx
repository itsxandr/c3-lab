"use client";
/**
 * Thin React wrapper around cubing.js <twisty-player>. The player is only the renderer;
 * logical state and validation come from the cube engine.
 */
import { useEffect, useRef, useState } from "react";
import type { TwistyPlayer } from "cubing/twisty";

export interface TwistyProps {
  alg: string;
  setup?: string;
  /** cubing.js stickering mask, e.g. "PLL", "OLL", "F2L", "Cross", "full" */
  stickering?: string;
  tempoScale?: number;
  className?: string;
  /** "3D" (default) or "2D" net, e.g. for scramble previews */
  visualization?: "3D" | "2D" | "experimental-2D-LL";
  controls?: boolean;
  onPlayer?: (p: TwistyPlayer) => void;
}

export function Twisty({ alg, setup = "", stickering = "full", tempoScale = 1, className, visualization = "3D", controls = true, onPlayer }: TwistyProps) {
  const host = useRef<HTMLDivElement>(null);
  const playerRef = useRef<TwistyPlayer | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { TwistyPlayer } = await import("cubing/twisty");
      if (cancelled || !host.current) return;
      const p = new TwistyPlayer({
        puzzle: "3x3x3",
        background: "none",
        controlPanel: controls ? "bottom-row" : "none",
        hintFacelets: visualization === "3D" ? "floating" : "none",
        visualization,
      });
      p.style.width = "100%";
      p.style.height = "100%";
      host.current.replaceChildren(p);
      playerRef.current = p;
      setReady(true);
      onPlayer?.(p);
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const player = playerRef.current;
    if (!ready || !player) return;
    player.experimentalSetupAlg = setup;
    player.alg = alg;
    player.tempoScale = tempoScale;
    player.experimentalStickering = stickering as never;
  }, [ready, alg, setup, tempoScale, stickering]);

  return <div ref={host} className={className} />;
}
