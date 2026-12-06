"use client";
import { useEffect, useMemo, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { ChevronLeft, ChevronRight, Copy, Maximize2 } from "lucide-react";
import { Twisty } from "@/components/cube/twisty";
import { elapsedMs, formatMs, formatSolve, sessionStats, SPLIT_NAMES } from "@/engines/timer-engine";
import { caseName } from "@/engines/scramble-engine";
import { useTimer } from "@/hooks/use-timer";
import { db, ensureDefaultSession, sessionSolves, type SolveRow } from "@/lib/database";
import { prettyCombo, useSettings } from "@/stores/settings";
import { useUI } from "@/stores/ui";
import { TimesChart, TimesHistogram } from "./charts";
import { SessionBar } from "./session-bar";
import { SolveList } from "./solve-list";
import { StatsPanel } from "./stats-panel";

const NO_SOLVES: SolveRow[] = [];

/** Keyboard (spacebar) / touch timer. A Bluetooth smart timer can later dispatch the same press/release inputs. */
export function TimerView() {
  const settings = useSettings();
  const focus = useUI((s) => s.focus);
  const [hydrated, setHydrated] = useState(false);

  // make sure a valid session is selected (after persisted settings load)
  useEffect(() => {
    (async () => {
      const cur = settings.currentSessionId ? await db().sessions.get(settings.currentSessionId) : undefined;
      if (!cur) settings.set({ currentSessionId: (await ensureDefaultSession()).id });
      setHydrated(true);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings.currentSessionId]);

  const sessionId = hydrated ? settings.currentSessionId : null;
  const solves = useLiveQuery(async () => (sessionId ? sessionSolves(sessionId) : []), [sessionId]) ?? NO_SOLVES;
  const t = useTimer(sessionId);
  const { state, now, alert, scramble } = t;
  const p = state.phase;
  const precision = settings.precision;
  // derived from the solves only, so frames that just move the clock don't recompute it
  const stats = useMemo(() => sessionStats(solves), [solves]);

  let display: string;
  let color = "text-ink";
  const inInspection = state.inspectionStart !== undefined && (p === "inspecting" || p === "holding" || p === "ready");
  if (inInspection) {
    const left = 15 - Math.floor((now - state.inspectionStart!) / 1000);
    display = left > 0 ? String(left) : left > -2 ? "+2" : "DNF";
    color = alert === 12 ? "text-danger" : alert === 8 ? "text-lime" : "text-silver";
  } else if (p === "running") {
    display = settings.hideWhileRunning ? "solve" : formatMs(elapsedMs(state, now), precision);
  } else if (p === "stopped" && !solves.length) {
    display = formatMs(elapsedMs(state, now), precision);
  } else {
    const last = solves.at(-1);
    display = last ? formatSolve(last, precision) : formatMs(0, precision);
  }
  if (p === "holding") color = "text-danger";
  if (p === "ready") color = "text-lime";

  const splitIdx = state.splitMarks.length;
  const busy = p === "running" || inInspection;

  return (
    <div className="flex flex-col gap-5">
      {!focus && <SessionBar sessionId={sessionId} />}

      <div className={`flex items-start gap-4 ${busy && focus ? "invisible" : ""}`}>
        <button onClick={t.prevScramble} disabled={!t.canGoBack || busy} className="mt-1 text-muted hover:text-ink disabled:opacity-30" title="Previous scramble"><ChevronLeft size={18} /></button>
        <div className="flex-1">
          <p data-testid="scramble" className="min-h-14 font-mono text-lg leading-relaxed text-silver">
            {scramble?.scramble ?? "Generating scramble…"}
          </p>
          {scramble && !scramble.randomState && <span className="text-[10px] uppercase tracking-wider text-lime-dim">Training setup (not a competition scramble)</span>}
        </div>
        <button onClick={() => scramble && navigator.clipboard?.writeText(scramble.scramble)} className="mt-1 text-muted hover:text-ink" title="Copy scramble"><Copy size={16} /></button>
        <button onClick={t.forwardScramble} disabled={busy} className="mt-1 text-muted hover:text-ink disabled:opacity-30" title={`Next scramble (${prettyCombo(settings.keys.newScramble)})`}><ChevronRight size={18} /></button>
        <button onClick={() => t.runAction("fullscreen")} className="mt-1 text-muted hover:text-ink" title={`Focus mode (${prettyCombo(settings.keys.fullscreen)})`}><Maximize2 size={16} /></button>
      </div>

      <div className={`grid gap-5 ${focus ? "" : "lg:grid-cols-[1fr_280px]"}`}>
        <div
          {...t.padHandlers}
          data-testid="timer-pad"
          className={`relative flex touch-none select-none flex-col items-center justify-center rounded-2xl ${focus ? "min-h-[70vh]" : "min-h-[45dvh] border border-line md:min-h-[38vh] bg-card/40"}`}
        >
          <div data-testid="timer-display" className={`tabular font-semibold leading-none ${color}`} style={{ fontSize: `min(${settings.timerFontRem}rem, 24vw)` }}>
            {display}
          </div>
          {inInspection && alert && <div className="mt-3 text-sm text-muted">{alert}s</div>}
          {p === "running" && settings.splitMode && <div className="mt-4 text-sm uppercase tracking-widest text-muted">splits: next press ends {SPLIT_NAMES[splitIdx]}</div>}
          {p !== "running" && !inInspection && (
            <div className="mt-4 min-h-6 text-sm">
              {t.revealCase && <span className="text-silver">Case was <b className="text-lime">{caseName(t.revealCase)}</b></span>}
              {t.lastRecords.length > 0 && <span className="ml-3 rounded-full bg-lime px-2 py-0.5 text-xs font-medium text-black">New PB: {t.lastRecords.join(", ")}</span>}
            </div>
          )}
          {!focus && p === "idle" && (
            <div className="absolute bottom-3 text-xs text-muted">
              <span className="md:hidden">Touch and hold until green, release to start, tap to stop</span><span className="hidden md:inline">Hold <kbd className="rounded bg-card-2 px-1.5">Space</kbd> (or touch) until green, release to start · {settings.stopKey === "any" ? "any key" : "Space"} stops</span>
            </div>
          )}
        </div>
        {!focus && (
          <div className="flex flex-col gap-4">
            {settings.showScrambleImage && scramble && (
              <div className="aspect-[4/3] rounded-2xl border border-line bg-card p-2">
                <Twisty alg="" setup={scramble.scramble} visualization="2D" orient="after" controls={false} className="h-full w-full" />
              </div>
            )}
            <StatsPanel stats={stats} precision={precision} />
          </div>
        )}
      </div>

      {!focus && (
        <div className="grid gap-5 lg:grid-cols-[280px_1fr]">
          <SolveList solves={solves} precision={precision} />
          <div className="flex flex-col gap-5">
            <div className="rounded-2xl border border-line bg-card p-4">
              <h2 className="mb-2 text-xs uppercase tracking-widest text-muted">Times · <span className="text-lime">ao5</span> · <span className="text-[#5aa9ff]">ao12</span></h2>
              <TimesChart solves={solves} />
            </div>
            <div className="rounded-2xl border border-line bg-card p-4">
              <h2 className="mb-2 text-xs uppercase tracking-widest text-muted">Distribution</h2>
              <TimesHistogram solves={solves} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
