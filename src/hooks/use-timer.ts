"use client";
/**
 * Wires the pure timer engine to keyboard + touch input, the scramble engine and Dexie.
 * Timing uses event timestamps (monotonic clock). requestAnimationFrame only drives the display.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import {
  elapsedMs,
  initialTimerState,
  inspectionAlert,
  newRecords,
  reduceTimer,
  splitDurations,
  tickTimer,
  type Penalty,
  type TimerInput,
  type TimerSettings,
  type TimerState,
} from "@/engines/timer-engine";
import { nextScramble, type Scramble } from "@/engines/scramble-engine";
import { db, newId, sessionSolves, type SolveRow } from "@/lib/database";
import { comboOf, useSettings, type Action } from "@/stores/settings";
import { useUI } from "@/stores/ui";

function beep(freq: number) {
  try {
    const ctx = new AudioContext();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.value = freq;
    g.gain.value = 0.08;
    o.connect(g).connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + 0.15);
  } catch {
    /* audio not available */
  }
}

export async function setPenalty(id: string, penalty: Penalty) {
  await db().solves.update(id, { penalty, updatedAt: Date.now() });
}

export function useTimer(sessionId: string | null) {
  const settings = useSettings();
  const { showToast, setFocus } = useUI();
  const engineSettings: TimerSettings = {
    inspection: settings.inspection,
    holdToStartMs: settings.holdToStartMs,
    splitMode: settings.splitMode,
  };
  const cfg = useRef(engineSettings);
  const [state, setState] = useState<TimerState>(initialTimerState);
  const stateRef = useRef(state);
  const [now, setNow] = useState(0);
  const [alert, setAlert] = useState<8 | 12 | null>(null);
  const [history, setHistory] = useState<Scramble[]>([]);
  const [histIdx, setHistIdx] = useState(-1);
  const scramble = histIdx >= 0 ? history[histIdx] : null;
  const scrambleRef = useRef<Scramble | null>(null);
  const [lastRecords, setLastRecords] = useState<string[]>([]);
  const [revealCase, setRevealCase] = useState<string | undefined>(undefined);

  useEffect(() => {
    cfg.current = engineSettings;
    stateRef.current = state;
    scrambleRef.current = scramble;
  });

  const loadScramble = useCallback(async () => {
    const s = await nextScramble(useSettings.getState().trainingMode);
    setHistory((h) => {
      const next = [...h.slice(-49), s];
      setHistIdx(next.length - 1);
      return next;
    });
  }, []);

  const prevScramble = () => setHistIdx((i) => Math.max(0, i - 1));
  const forwardScramble = () => (histIdx < history.length - 1 ? setHistIdx(histIdx + 1) : loadScramble());

  // new scramble on mount and whenever the training mode changes
  useEffect(() => {
    let cancelled = false;
    nextScramble(settings.trainingMode).then((s) => {
      if (cancelled) return;
      setHistory((h) => {
        const next = [...h.slice(-49), s];
        setHistIdx(next.length - 1);
        return next;
      });
    });
    return () => {
      cancelled = true;
    };
  }, [settings.trainingMode]);

  const save = useCallback(
    async (s: TimerState, device: SolveRow["inputDevice"]) => {
      const sc = scrambleRef.current;
      if (!sessionId || !sc) return;
      const t = Date.now();
      const row: SolveRow = {
        id: newId(),
        sessionId,
        timeMs: elapsedMs(s, 0),
        penalty: s.inspectionPenalty,
        scramble: sc.scramble,
        scrambleSource: sc.source,
        scrambleVersion: sc.version,
        caseId: sc.caseId,
        splits: splitDurations(s),
        inputDevice: device,
        createdAt: t,
        updatedAt: t,
      };
      await db().solves.add(row);
      setRevealCase(sc.caseId);
      setLastRecords(newRecords(await sessionSolves(sessionId)));
      loadScramble();
    },
    [sessionId, loadScramble],
  );

  const dispatch = useCallback(
    (input: TimerInput, device: SolveRow["inputDevice"] = "keyboard") => {
      const prev = stateRef.current;
      const next = reduceTimer(prev, input, cfg.current);
      stateRef.current = next;
      setState(next);
      // the frame loop skips `now` while idle, so refresh it here: the first running / inspecting render
      // must not compute elapsed time from a stale clock
      if (next !== prev) setNow(performance.now());
      if (next.phase === "running" && prev.phase !== "running") {
        setRevealCase(undefined);
        setLastRecords([]);
      }
      if (next.phase === "stopped" && prev.phase === "running") save(next, device);
      if (next.phase === "inspecting" && prev.phase !== "inspecting") setAlert(null);
    },
    [save],
  );

  // display loop + hold→ready + inspection alerts
  useEffect(() => {
    let raf = 0;
    let lastInspect = 0;
    const loop = () => {
      const t = performance.now();
      const s = stateRef.current;
      // Only re-render every frame while the clock is visibly moving (inspection countdown or a running solve).
      // When idle or stopped nothing on screen depends on `now`, and re-rendering 60 times a second there kept
      // the main thread busy and starved page navigation (leaving the Timer took seconds).
      if (s.phase === "running" || (s.inspectionStart !== undefined && (s.phase === "inspecting" || s.phase === "holding" || s.phase === "ready"))) setNow(t);
      const ticked = tickTimer(s, t, cfg.current);
      if (ticked !== s) {
        stateRef.current = ticked;
        setState(ticked);
      }
      if (s.inspectionStart !== undefined && (s.phase === "inspecting" || s.phase === "holding" || s.phase === "ready")) {
        const el = t - s.inspectionStart;
        const a = inspectionAlert(lastInspect, el);
        if (a && useSettings.getState().inspectionAlerts) {
          setAlert(a);
          if (useSettings.getState().inspectionSound) beep(a === 8 ? 660 : 880);
        }
        lastInspect = el;
      } else lastInspect = 0;
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  const lastSolve = useCallback(async () => {
    if (!sessionId) return undefined;
    const all = await sessionSolves(sessionId);
    return all.at(-1);
  }, [sessionId]);

  const runAction = useCallback(
    async (a: Action) => {
      const phase = stateRef.current.phase;
      if (phase === "running") return;
      switch (a) {
        case "newScramble":
          return loadScramble();
        case "cancel":
          return dispatch({ type: "cancel" });
        case "fullscreen": {
          const f = !useUI.getState().focus;
          setFocus(f);
          if (f) document.documentElement.requestFullscreen?.().catch(() => {});
          else if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
          return;
        }
        case "deleteLast": {
          const s = await lastSolve();
          if (!s) return;
          await db().solves.delete(s.id);
          showToast({ text: "Deleted last solve", action: { label: "Undo", run: () => db().solves.add(s) } });
          return;
        }
        default: {
          const s = await lastSolve();
          if (!s) return;
          const pen: Penalty = a === "penaltyOk" ? "none" : a === "penaltyPlus2" ? "+2" : "DNF";
          await setPenalty(s.id, pen);
        }
      }
    },
    [dispatch, loadScramble, lastSolve, setFocus, showToast],
  );

  // keyboard
  useEffect(() => {
    const isTyping = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      return !!el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable);
    };
    const down = (e: KeyboardEvent) => {
      if (isTyping(e) || document.querySelector("[data-modal-open]")) return;
      const phase = stateRef.current.phase;
      if (phase === "running") {
        const stopKey = useSettings.getState().stopKey;
        if (e.code === "Space" || (stopKey === "any" && !["ShiftLeft", "ShiftRight", "MetaLeft", "MetaRight", "AltLeft", "AltRight", "ControlLeft", "ControlRight"].includes(e.code))) {
          e.preventDefault();
          if (!e.repeat) dispatch({ type: "press", at: e.timeStamp });
        }
        return;
      }
      if (e.code === "Space") {
        e.preventDefault();
        if (!e.repeat) dispatch({ type: "press", at: e.timeStamp });
        return;
      }
      const combo = comboOf(e);
      const keys = useSettings.getState().keys;
      const action = (Object.keys(keys) as Action[]).find((a) => keys[a] === combo);
      if (action) {
        e.preventDefault();
        runAction(action);
      }
    };
    const up = (e: KeyboardEvent) => {
      if (e.code !== "Space" || isTyping(e)) return;
      e.preventDefault();
      dispatch({ type: "release", at: e.timeStamp });
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, [dispatch, runAction]);

  // touch / mouse pad
  const padHandlers = {
    onPointerDown: (e: React.PointerEvent) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      dispatch({ type: "press", at: e.timeStamp }, "touch");
    },
    onPointerUp: (e: React.PointerEvent) => dispatch({ type: "release", at: e.timeStamp }, "touch"),
  };

  return { state, now, alert, scramble, prevScramble, forwardScramble, canGoBack: histIdx > 0, padHandlers, lastRecords, revealCase, runAction };
}
