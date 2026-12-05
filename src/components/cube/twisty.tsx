"use client";
/**
 * Thin React wrapper around cubing.js <twisty-player>. The player is only the renderer;
 * logical state and validation come from the cube engine.
 */
import { useEffect, useRef, useState } from "react";
import type { TwistyPlayer } from "cubing/twisty";
import { DEFAULT_CAMERA, BOTTOM_ROTATION, maskForBottom, withBottom } from "@/engines/cube-engine/orientation";
import { useSettings } from "@/stores/settings";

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
  /**
   * Turn the displayed cube to the user's bottom colour. "before" (default) is for cases and algorithms: the
   * cube is turned first, then the setup applied. "after" is for scrambles, which are applied in WCA
   * orientation and then turned over, like at the table. false leaves the cube as is (Cross Lab).
   */
  orient?: "before" | "after" | false;
}

export function Twisty({ alg, setup = "", stickering = "full", tempoScale = 1, className, visualization = "3D", controls = true, onPlayer, orient = "before" }: TwistyProps) {
  const bottomSetting = useSettings((st) => st.bottomColor);
  const bottom = orient ? bottomSetting : "yellow";
  const turnAfter = orient === "after";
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
      p.cameraLatitude = DEFAULT_CAMERA.latitude;
      p.cameraLongitude = DEFAULT_CAMERA.longitude;
      p.cameraDistance = DEFAULT_CAMERA.distance;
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
    let cancelled = false;
    player.experimentalSetupAlg = turnAfter ? `${setup} ${BOTTOM_ROTATION[bottom]}`.trim() : withBottom(setup, bottom);
    player.alg = alg;
    player.tempoScale = tempoScale;
    (async () => {
      const mask = await maskForBottom(stickering, turnAfter ? "yellow" : bottom);
      if (cancelled) return;
      player.experimentalStickeringMaskOrbits = mask;
    })();
    return () => {
      cancelled = true;
    };
  }, [ready, alg, setup, tempoScale, stickering, bottom, turnAfter]);

  return <div ref={host} className={className} />;
}
