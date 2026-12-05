"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useLiveQuery } from "dexie-react-hooks";
import { Twisty } from "@/components/cube/twisty";
import { Button } from "@/components/ui/modal";
import {
  analyseCross,
  COLORS,
  CROSS_EDGES,
  edgeStates,
  expandMoves,
  initCross,
  relabel,
  ROTATION_FOR,
  solveEdges,
  type CrossAnalysis,
  type CrossColor,
} from "@/engines/cross-engine";
import { cubingJsProvider } from "@/engines/scramble-engine";
import { db, newId } from "@/lib/database";

type Mode = "inspection" | "drill";
const SWATCH: Record<CrossColor, string> = { white: "#f5f5f5", yellow: "#ffd500", green: "#00c853", blue: "#2962ff", red: "#e53935", orange: "#ff8f00" };

interface Round {
  scramble: string; // WCA orientation
  /** for drills: moves (held frame) already applied that solve 3 edges */
  partial: string;
  started: number;
}

interface Verdict {
  solved: boolean;
  length: number;
  optimal: number;
  solutions: string[];
  error?: string;
  byColor?: CrossAnalysis[];
  ms: number;
}

export function CrossLab() {
  const params = useSearchParams();
  const [mode, setMode] = useState<Mode>(params.get("mode") === "drill" ? "drill" : "inspection");
  const [color, setColor] = useState<CrossColor>("white");
  const [round, setRound] = useState<Round | null>(null);
  const [plan, setPlan] = useState("");
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [now, setNow] = useState(0);
  const [ready, setReady] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const attempts = useLiveQuery(() => db().crossAttempts.orderBy("createdAt").reverse().limit(20).toArray(), []) ?? [];

  useEffect(() => {
    initCross().then(() => setReady(true));
  }, []);

  const newRound = useCallback(async () => {
    setVerdict(null);
    setPlan("");
    const { scramble } = await cubingJsProvider.generate("333");
    let partial = "";
    if (mode === "drill") {
      const st = edgeStates(relabel(scramble, color));
      const keep = [...CROSS_EDGES].sort(() => Math.random() - 0.5).slice(0, 3);
      partial = (solveEdges(st, CROSS_EDGES, keep, { limit: 1 })[0] ?? []).join(" ");
    }
    setRound({ scramble, partial, started: performance.now() });
    setTimeout(() => input.current?.focus(), 0);
  }, [mode, color]);

  useEffect(() => {
    if (!ready) return;
    const t = setTimeout(newRound, 0);
    return () => clearTimeout(t);
  }, [ready, newRound]);

  useEffect(() => {
    if (!round || verdict) return;
    const id = setInterval(() => setNow(performance.now()), 200);
    return () => clearInterval(id);
  }, [round, verdict]);

  const submit = async () => {
    if (!round) return;
    const ms = performance.now() - round.started;
    const held = `${relabel(round.scramble, color)} ${round.partial}`;
    let moves: string[];
    try {
      moves = expandMoves(plan);
    } catch {
      setVerdict({ solved: false, length: 0, optimal: 0, solutions: [], error: "Use outer face turns only: U D F B R L with ' or 2.", ms });
      return;
    }
    const st = edgeStates(`${held} ${moves.join(" ")}`);
    const solved = st.every((s, k) => s === CROSS_EDGES[k] * 2);
    const sols = solveEdges(edgeStates(held), CROSS_EDGES, CROSS_EDGES, { limit: 4 }).map((s) => s.join(" "));
    const optimal = sols[0]?.split(" ").filter(Boolean).length ?? 0;
    const byColor = mode === "inspection" ? COLORS.map((c) => analyseCross(round.scramble, c, 1)) : undefined;
    const v = { solved, length: moves.length, optimal, solutions: sols, byColor, ms };
    setVerdict(v);
    await db().crossAttempts.add({ id: newId(), mode, color, scramble: round.scramble, plan: moves.join(" "), solved, length: moves.length, optimal, ms: Math.round(ms), createdAt: Date.now() });
  };

  const inspectLeft = round && !verdict ? 15 - Math.floor((now - round.started) / 1000) : null;
  const heldSetup = round ? `${round.scramble} ${ROTATION_FOR[color]} ${round.partial}` : "";
  const shownAlg = verdict ? (verdict.solved && verdict.error === undefined ? expandSafe(plan) : verdict.solutions[0] ?? "") : "";
  const recent = attempts.filter((a) => a.mode === mode).slice(0, 10);
  const avgExtra = recent.length ? (recent.reduce((s, a) => s + (a.solved ? a.length - a.optimal : 3), 0) / recent.length).toFixed(1) : null;

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-5">
      <Link href="/learn" className="text-sm text-muted hover:text-ink">← Learn</Link>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Cross Lab</h1>
          <p className="text-sm text-muted">{mode === "inspection" ? "Plan the whole cross in 15 s, type it, and compare with the optimal solution." : "Three cross edges are done. Insert the last one in as few moves as possible."}</p>
        </div>
        <div className="flex gap-2">
          <Button variant={mode === "inspection" ? "primary" : "ghost"} onClick={() => setMode("inspection")}>Inspection trainer</Button>
          <Button variant={mode === "drill" ? "primary" : "ghost"} onClick={() => setMode("drill")}>Last-edge drill</Button>
        </div>
      </header>

      <div className="flex items-center gap-2 text-sm text-muted">
        Cross colour (held on the bottom):
        {COLORS.map((c) => (
          <button key={c} aria-label={c} title={c} onClick={() => setColor(c)} className={`h-6 w-6 rounded-md border-2 ${c === color ? "border-lime" : "border-transparent"}`} style={{ background: SWATCH[c] }} />
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_400px]">
        <div className="aspect-square max-h-[65vh] rounded-2xl border border-line bg-card">
          {round && <Twisty key={heldSetup + (verdict ? "v" : "")} setup={heldSetup} alg={shownAlg} stickering={verdict && color === "yellow" ? "Cross" : "full"} tempoScale={0.8} orient={false} controls={!!verdict} className="h-full w-full" />}
        </div>
        <div className="flex flex-col gap-4">
          <div className="rounded-2xl border border-line bg-card p-4">
            <div className="text-xs uppercase tracking-widest text-muted">Scramble (WCA orientation: white top, green front)</div>
            <p data-testid="cross-scramble" className="mt-1 font-mono text-silver">{round?.scramble ?? "…"}</p>
            {round?.partial && <p className="mt-2 text-xs text-muted">Then (holding {color} on the bottom): <span className="font-mono text-silver">{round.partial}</span></p>}
          </div>
          {!verdict && (
            <form onSubmit={(e) => { e.preventDefault(); submit(); }} className="flex flex-col gap-3 rounded-2xl border border-line bg-card p-4">
              {mode === "inspection" && inspectLeft !== null && (
                <div className={`tabular text-4xl font-semibold ${inspectLeft <= 3 ? "text-danger" : inspectLeft <= 7 ? "text-lime" : ""}`}>{inspectLeft > 0 ? inspectLeft : "time!"}</div>
              )}
              <label className="text-sm text-muted">Your {mode === "inspection" ? "cross" : "insert"} (holding {color} on the bottom)</label>
              <input ref={input} value={plan} onChange={(e) => setPlan(e.target.value)} placeholder="e.g. D R' F D2" className="rounded-lg border border-line bg-card-2 px-3 py-2 font-mono" />
              <div className="flex gap-2">
                <Button variant="primary" type="submit" disabled={!plan.trim()}>Check</Button>
                <Button type="button" onClick={() => { setPlan(""); submit(); }}>Show me</Button>
              </div>
            </form>
          )}
          {verdict && (
            <div className="flex flex-col gap-3 rounded-2xl border border-line bg-card p-4 text-sm">
              {verdict.error ? (
                <p className="text-danger">{verdict.error}</p>
              ) : plan.trim() ? (
                <p className={verdict.solved ? "text-lime" : "text-danger"}>
                  {verdict.solved ? (verdict.length === verdict.optimal ? `Optimal! ${verdict.length} moves.` : `Solved in ${verdict.length} moves (optimal is ${verdict.optimal}).`) : "That doesn't solve the cross."}
                </p>
              ) : null}
              <div>
                <div className="text-xs uppercase tracking-widest text-muted">Optimal ({verdict.optimal} moves)</div>
                {verdict.solutions.map((s) => <div key={s} data-testid="optimal-solution" className="font-mono text-silver">{s || "(already solved)"}</div>)}
              </div>
              {verdict.byColor && (
                <div>
                  <div className="text-xs uppercase tracking-widest text-muted">Optimal by colour</div>
                  <div className="mt-1 grid grid-cols-3 gap-1">
                    {verdict.byColor.map((b) => (
                      <button key={b.color} onClick={() => setColor(b.color)} className="flex items-center gap-2 rounded border border-line px-2 py-1 text-left">
                        <span className="h-3 w-3 rounded-sm" style={{ background: SWATCH[b.color] }} /> {b.optimal}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <div className="flex gap-2">
                <Button variant="primary" onClick={newRound}>Next</Button>
                <Button onClick={() => { setVerdict(null); setPlan(""); setTimeout(() => input.current?.focus(), 0); }}>Try this one again</Button>
              </div>
            </div>
          )}
          {avgExtra !== null && <p className="text-xs text-muted">Last {recent.length} attempts: {recent.filter((a) => a.solved).length} solved, +{avgExtra} moves over optimal on average.</p>}
        </div>
      </div>
    </div>
  );
}

function expandSafe(a: string) {
  try {
    return expandMoves(a).join(" ");
  } catch {
    return "";
  }
}
