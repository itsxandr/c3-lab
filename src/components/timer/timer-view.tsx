"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { RefreshCw } from "lucide-react";
import { cubingJsProvider, type Scramble } from "@/engines/scramble-engine";
import {
  averageOf,
  bestSingle,
  DEFAULT_SETTINGS,
  elapsedMs,
  formatMs,
  initialTimerState,
  reduceTimer,
  tickTimer,
  type Penalty,
  type TimerState,
} from "@/engines/timer-engine";
import { db, ensureDefaultSession, newId, type SolveRow } from "@/lib/database";

async function setPenalty(id: string, penalty: Penalty) {
  await db().solves.update(id, { penalty, updatedAt: Date.now() });
}

/** Keyboard (spacebar) timer. A Bluetooth smart timer can later dispatch the same press/release inputs. */
export function TimerView() {
  const [state, setState] = useState<TimerState>(initialTimerState);
  const [now, setNow] = useState(0);
  const [scramble, setScramble] = useState<Scramble | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [inspection, setInspection] = useState(DEFAULT_SETTINGS.inspection);
  const settings = { ...DEFAULT_SETTINGS, inspection };
  const stateRef = useRef(state);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  const solves = useLiveQuery(
    async () => (sessionId ? db().solves.where("[sessionId+createdAt]").between([sessionId, 0], [sessionId, Infinity]).toArray() : []),
    [sessionId],
  );

  const nextScramble = useCallback(async () => {
    setScramble(null);
    setScramble(await cubingJsProvider.generate("333"));
  }, []);

  useEffect(() => {
    ensureDefaultSession().then((s) => setSessionId(s.id));
    cubingJsProvider.generate("333").then(setScramble);
  }, []);

  // animation loop only for display + hold->ready; timing itself uses performance.now() stamps
  useEffect(() => {
    let raf = 0;
    const loop = () => {
      const t = performance.now();
      setNow(t);
      setState((s) => tickTimer(s, t, settings));
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inspection]);

  const saveSolve = useCallback(
    async (s: TimerState) => {
      if (!sessionId || !scramble) return;
      const t = Date.now();
      const row: SolveRow = {
        id: newId(),
        sessionId,
        timeMs: elapsedMs(s, 0),
        penalty: s.inspectionPenalty,
        scramble: scramble.scramble,
        scrambleSource: scramble.source,
        scrambleVersion: scramble.version,
        inputDevice: "keyboard",
        createdAt: t,
        updatedAt: t,
      };
      await db().solves.add(row);
      nextScramble();
    },
    [sessionId, scramble, nextScramble],
  );

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.code === "Escape") return setState(initialTimerState);
      if (e.code === "KeyR" && stateRef.current.phase !== "running") return void nextScramble();
      if (e.code !== "Space") {
        // any key stops a running solve (like csTimer)
        if (stateRef.current.phase === "running") {
          const s = reduceTimer(stateRef.current, { type: "press", at: e.timeStamp }, settings);
          setState(s);
          saveSolve(s);
        }
        return;
      }
      e.preventDefault();
      if (e.repeat) return;
      const s = reduceTimer(stateRef.current, { type: "press", at: e.timeStamp }, settings);
      setState(s);
      if (s.phase === "stopped" && stateRef.current.phase === "running") saveSolve(s);
    };
    const up = (e: KeyboardEvent) => {
      if (e.code !== "Space") return;
      e.preventDefault();
      setState((s) => reduceTimer(s, { type: "release", at: e.timeStamp }, settings));
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [saveSolve, inspection]);


  const list = solves ?? [];
  const p = state.phase;
  let display: string;
  let color = "text-ink";
  if (p === "inspecting" || ((p === "holding" || p === "ready") && state.inspectionStart !== undefined)) {
    const left = 15 - Math.floor((now - (state.inspectionStart ?? now)) / 1000);
    display = left > 0 ? String(left) : left > -2 ? "+2" : "DNF";
    color = "text-silver";
  } else if (p === "running" || p === "stopped") {
    display = formatMs(elapsedMs(state, now));
  } else {
    const last = list.at(-1);
    display = last ? formatMs(last.penalty === "DNF" ? Infinity : last.timeMs + (last.penalty === "+2" ? 2000 : 0)) : "0.00";
  }
  if (p === "holding") color = "text-danger";
  if (p === "ready") color = "text-lime";

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-start justify-between gap-4">
        <p className="font-mono text-lg leading-relaxed text-silver min-h-14">{scramble?.scramble ?? "Generating random-state scramble…"}</p>
        <button onClick={nextScramble} className="rounded-lg border border-line p-2 text-muted hover:text-lime" title="New scramble (R)">
          <RefreshCw size={16} />
        </button>
      </div>
      <div className={`tabular select-none text-center text-[9rem] font-semibold leading-none py-10 ${color}`}>{display}</div>
      <div className="flex items-center justify-center gap-6 text-sm text-muted">
        <span>Hold <kbd className="rounded bg-card-2 px-1.5">Space</kbd> until green, release to start, any key to stop</span>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={inspection} onChange={(e) => setInspection(e.target.checked)} /> 15s inspection
        </label>
      </div>
      <div className="grid grid-cols-4 gap-4 rounded-2xl border border-line bg-card p-5">
        <Mini label="Single PB" v={formatMs(bestSingle(list))} />
        <Mini label="Ao5" v={formatMs(averageOf(list, 5))} />
        <Mini label="Ao12" v={formatMs(averageOf(list, 12))} />
        <Mini label="Solves" v={String(list.length)} />
      </div>
      <div className="rounded-2xl border border-line bg-card">
        {list.slice(-12).reverse().map((s, i) => (
          <div key={s.id} className="flex items-center gap-4 border-b border-line px-5 py-2 text-sm last:border-0">
            <span className="w-8 text-muted">{list.length - i}</span>
            <span className="tabular w-20 font-medium">{formatMs(s.penalty === "DNF" ? Infinity : s.timeMs + (s.penalty === "+2" ? 2000 : 0))}</span>
            <span className="flex-1 truncate font-mono text-xs text-muted">{s.scramble}</span>
            {(["none", "+2", "DNF"] as const).map((pen) => (
              <button key={pen} onClick={() => setPenalty(s.id, pen)} className={`text-xs ${s.penalty === pen ? "text-lime" : "text-muted hover:text-ink"}`}>
                {pen === "none" ? "OK" : pen}
              </button>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

function Mini({ label, v }: { label: string; v: string }) {
  return (
    <div>
      <div className="text-xs text-muted">{label}</div>
      <div className="tabular text-2xl font-semibold">{v}</div>
    </div>
  );
}
