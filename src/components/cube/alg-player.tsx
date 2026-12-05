"use client";
/**
 * 3D player with step controls and move-synced notation. The cubing.js player owns the animation;
 * we read its model (current move index, indexer) and never recompute cube state ourselves.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import type { TwistyPlayer } from "cubing/twisty";
import { Twisty } from "./twisty";
import { algLeaves } from "@/engines/cube-engine";
import { CUBE_COLORS, DEFAULT_CAMERA, lookAtHint, viewerFaces } from "@/engines/cube-engine/orientation";
import { useSettings } from "@/stores/settings";

interface Props {
  alg: string;
  setup?: string;
  stickering?: string;
  speed?: number;
  /** stage of the case (f2l, oll, pll …): drives the "where to look" hint */
  stage?: string;
}

export function AlgPlayer({ alg, setup = "", stickering = "full", speed = 1, stage }: Props) {
  const bottom = useSettings((st) => st.bottomColor);
  const faces = viewerFaces(bottom);
  const playerRef = useRef<TwistyPlayer | null>(null);
  const [ready, setReady] = useState(false);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const leaves = algLeaves(alg);
  const total = leaves.length;

  const onPlayer = useCallback((p: TwistyPlayer) => {
    playerRef.current = p;
    setReady(true);
  }, []);

  // Follow the player's current move index (animated or scrubbed).
  useEffect(() => {
    const p = playerRef.current;
    if (!ready || !p) return;
    const model = p.experimentalModel;
    model.detailedTimelineInfo.addFreshListener(async (d) => {
      // "Moves completed" = leaves whose end time is at or before the playhead.
      const ix = await model.indexer.get();
      const n = ix.numAnimatedLeaves();
      if (d.atStart) return setIndex(0);
      if (d.atEnd) return setIndex(n);
      let done = 0;
      while (done < n && ix.indexToMoveStartTimestamp(done as never) + ix.moveDuration(done as never) <= d.timestamp + 0.5) done++;
      setIndex(done);
    });
    p.experimentalModel.playingInfo.addFreshListener((i) => setPlaying(i.playing));
  }, [ready]);

  const jump = useCallback(async (i: number) => {
    const p = playerRef.current;
    if (!p) return;
    p.pause();
    const n = leaves.length;
    const k = Math.max(0, Math.min(n, i));
    if (k >= n) return p.jumpToEnd({ flash: false });
    if (k === 0) return p.jumpToStart({ flash: false });
    // Playhead at the end of leaf k-1 = exactly k moves completed.
    const ix = await p.experimentalModel.indexer.get();
    const last = (k - 1) as never;
    p.experimentalModel.timestampRequest.set((ix.indexToMoveStartTimestamp(last) + ix.moveDuration(last)) as never);
  }, [leaves.length]);

  const resetView = useCallback(() => {
    const p = playerRef.current;
    if (!p) return;
    p.cameraLatitude = DEFAULT_CAMERA.latitude;
    p.cameraLongitude = DEFAULT_CAMERA.longitude;
    p.cameraDistance = DEFAULT_CAMERA.distance;
  }, []);

  const step = useCallback((d: number) => jump(index + d), [jump, index]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable)) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.code === "KeyP") { e.preventDefault(); playerRef.current?.togglePlay(); }
      else if (e.code === "ArrowRight") { e.preventDefault(); void step(1); }
      else if (e.code === "ArrowLeft") { e.preventDefault(); void step(-1); }
      else if (e.code === "Home") { e.preventDefault(); playerRef.current?.jumpToStart({ flash: false }); }
      else if (e.code === "End") { e.preventDefault(); playerRef.current?.jumpToEnd({ flash: false }); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [step]);

  return (
    <div className="flex flex-col gap-3">
      <div className="relative aspect-square max-h-[60vh] rounded-2xl border border-line bg-card">
        <Twisty alg={alg} setup={setup} stickering={stickering} tempoScale={speed} controls={false} onPlayer={onPlayer} className="h-full w-full" />
        <div className="pointer-events-none absolute bottom-3 left-3 max-w-[62%] rounded-xl border border-line bg-bg/80 px-2 py-1.5 sm:px-3 sm:py-2 text-xs backdrop-blur" data-testid="view-guide">
          <div className="mb-1 hidden font-medium text-silver sm:block">Look at: {lookAtHint(stage)}</div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-muted">
            {(["U", "F", "R"] as const).map((f) => (
              <span key={f} className="flex items-center gap-1" data-testid={`face-${f}`}>
                <span className="h-2.5 w-2.5 rounded-sm border border-black/40" style={{ background: CUBE_COLORS[faces[f]] }} />
                {f === "U" ? "Top" : f === "F" ? "Front" : "Right"}: {faces[f]}
              </span>
            ))}
          </div>
        </div>
        <button onClick={resetView} data-testid="reset-view" className="absolute bottom-3 right-3 rounded-lg border border-line bg-bg/80 px-3 py-1.5 text-xs text-silver hover:border-lime-dim">Reset view</button>
      </div>
      <div className="flex items-center gap-2" data-testid="player-controls">
        <button onClick={() => playerRef.current?.jumpToStart({ flash: false })} className="rounded-lg border border-line px-3 py-1.5 text-sm" aria-label="Start">⏮</button>
        <button onClick={() => void step(-1)} className="rounded-lg border border-line px-3 py-1.5 text-sm" aria-label="Step back">←</button>
        <button onClick={() => playerRef.current?.togglePlay()} className="rounded-lg bg-lime px-4 py-1.5 text-sm font-medium text-black" data-testid="play">{playing ? "Pause" : "Play"}</button>
        <button onClick={() => void step(1)} className="rounded-lg border border-line px-3 py-1.5 text-sm" aria-label="Step forward">→</button>
        <button onClick={() => playerRef.current?.jumpToEnd({ flash: false })} className="rounded-lg border border-line px-3 py-1.5 text-sm" aria-label="End">⏭</button>
        <span className="ml-auto font-mono text-xs text-muted" data-testid="step-counter">{Math.min(index, total)} / {total}</span>
      </div>
      <input type="range" min={0} max={total} value={Math.min(index, total)} onChange={(e) => void jump(+e.target.value)} className="w-full accent-[#c6f432]" aria-label="Scrub" />
      <div className="flex flex-wrap gap-1.5 font-mono text-lg" data-testid="notation">
        {leaves.map((m, i) => (
          <button key={i} onClick={() => void jump(i + 1)} data-testid="move" data-done={i < index} className={`rounded px-1.5 py-0.5 ${i < index ? "text-lime" : i === index ? "bg-card-2 text-white" : "text-muted"}`}>
            {m}
          </button>
        ))}
      </div>
    </div>
  );
}
