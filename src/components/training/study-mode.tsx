"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/modal";
import type { AlgorithmCase } from "@/data/algorithms";
import { invertAlg } from "@/engines/cube-engine";
import { describeMove, movesOf, stageLabel, studyNotes } from "@/engines/training-engine/help";
import { markStudied } from "@/lib/database";
import { CaseView } from "./case-view";
import { CaseThumb } from "./case-thumb";

/**
 * Study mode: see a case and its algorithm before any quiz. Watch it animated, or go through it one move
 * at a time with each move in words. Marking a case studied is what lets it be quizzed.
 */
export function StudyMode({ title, cases, startId, studied, onClose }: { title: string; cases: AlgorithmCase[]; startId?: string; studied: Set<string>; onClose: () => void }) {
  const [idx, setIdx] = useState(() => Math.max(0, cases.findIndex((c) => c.id === startId)));
  const [variant, setVariant] = useState(0);
  const [mode, setMode] = useState<"steps" | "watch">("steps");
  const [step, setStep] = useState(0);
  const [tempo, setTempo] = useState(0.6);
  const c = cases[idx];
  const alg = c.algs[Math.min(variant, c.algs.length - 1)];
  const moves = useMemo(() => movesOf(alg), [alg]);
  const base = c.setup ?? invertAlg(c.algs[0]);
  const notes = studyNotes(c);
  const isStudied = studied.has(c.id);
  const done = cases.filter((x) => studied.has(x.id)).length;

  const goCase = (i: number) => {
    setIdx(Math.max(0, Math.min(cases.length - 1, i)));
    setVariant(0);
    setStep(0);
  };

  // arrow keys step through the moves
  useEffect(() => {
    if (mode !== "steps") return;
    const k = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === "INPUT") return;
      if (e.key === "ArrowRight") setStep((s) => Math.min(moves.length, s + 1));
      else if (e.key === "ArrowLeft") setStep((s) => Math.max(0, s - 1));
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [mode, moves.length]);

  const studyAndNext = async () => {
    await markStudied([c.id]);
    const nextUnstudied = cases.findIndex((x, i) => i > idx && !studied.has(x.id));
    if (nextUnstudied >= 0) goCase(nextUnstudied);
  };

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-4" data-testid="study-mode">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-xs uppercase tracking-widest text-lime">Study · {title}</div>
          <p className="text-xs text-muted" data-testid="study-progress">{done}/{cases.length} studied. Only studied cases are quizzed.</p>
        </div>
        <Button onClick={onClose} data-testid="study-close">← Back to training</Button>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1" data-testid="study-strip">
        {cases.map((x, i) => (
          <button key={x.id} onClick={() => goCase(i)} title={x.name} aria-label={x.name} aria-current={i === idx} className={`relative w-16 shrink-0 rounded-lg border p-1 ${i === idx ? "border-lime" : "border-line"}`}>
            <CaseThumb c={x} />
            {studied.has(x.id) && <span className="absolute right-0.5 top-0.5 rounded bg-lime px-1 text-[9px] text-black">✓</span>}
          </button>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="flex flex-col gap-3">
          {mode === "watch" ? (
            <CaseView key={`${c.id}-${variant}-watch`} c={c} setup={base} alg={alg} controls tempo={tempo} className="max-h-[62vh]" />
          ) : (
            <CaseView key={`${c.id}-steps`} c={c} setup={`${base} ${moves.slice(0, step).join(" ")}`.trim()} className="max-h-[62vh]" />
          )}
          {mode === "steps" && (
            <div className="rounded-2xl border border-line bg-card p-4" data-testid="study-steps">
              <div className="flex flex-wrap gap-1.5 font-mono text-sm">
                {moves.map((m, i) => (
                  <button key={i} onClick={() => setStep(i + 1)} data-testid="study-move" className={`rounded px-1.5 py-0.5 ${i < step ? "bg-card-2 text-silver" : "text-muted"} ${i === step ? "ring-1 ring-lime text-ink" : ""}`}>{m}</button>
                ))}
              </div>
              <p className="mt-3 min-h-10 text-sm" data-testid="study-move-text">
                {step < moves.length ? <>Next: {describeMove(moves[step])}</> : <span className="text-lime">Done: {c.stage === "lbl" && c.group === "First-layer corners" ? "the corner is in." : c.stage === "lbl" || c.stage === "f2l" ? "the slot is solved." : "the case is solved."} Try it on your cube from the start.</span>}
              </p>
              <div className="mt-2 flex items-center gap-2">
                <Button onClick={() => setStep(0)} disabled={step === 0}>Restart</Button>
                <Button onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0} data-testid="step-back">← Move</Button>
                <Button variant="primary" onClick={() => setStep((s) => Math.min(moves.length, s + 1))} disabled={step >= moves.length} data-testid="step-next">Move →</Button>
                <span className="ml-auto text-xs text-muted">{step}/{moves.length} · arrow keys work too</span>
              </div>
            </div>
          )}
          {mode === "watch" && (
            <label className="text-sm text-muted">
              Speed {tempo.toFixed(1)}×
              <input type="range" min={0.2} max={2} step={0.1} value={tempo} onChange={(e) => setTempo(+e.target.value)} className="w-full accent-[#c6f432]" />
            </label>
          )}
        </div>

        <div className="flex flex-col gap-4">
          <div className="rounded-2xl border border-line bg-card p-4">
            <div className="text-xs text-muted">{stageLabel(c.stage)}{c.group && ` · ${c.group}`} · {idx + 1}/{cases.length}</div>
            <h2 className="text-xl font-semibold" data-testid="study-name">{c.name}</h2>
            <p className="mt-2 text-sm text-muted">Look at: {notes.look}</p>
            <p className="mt-2 text-sm" data-testid="study-recognition">{notes.technique}</p>
            <div className="mt-3 flex gap-2 text-xs">
              <button onClick={() => setMode("steps")} data-testid="mode-steps" className={`rounded-full border px-3 py-1 ${mode === "steps" ? "border-lime text-lime" : "border-line text-silver"}`}>Step by step</button>
              <button onClick={() => setMode("watch")} data-testid="mode-watch" className={`rounded-full border px-3 py-1 ${mode === "watch" ? "border-lime text-lime" : "border-line text-silver"}`}>Watch it</button>
            </div>
            <div className="mt-3 flex flex-col gap-1">
              {c.algs.map((a, k) => (
                <button key={a} onClick={() => { setVariant(k); setStep(0); }} className={`rounded px-2 py-1 text-left font-mono text-sm ${k === variant ? "bg-card-2 text-silver" : "text-muted hover:text-silver"}`}>
                  {a}{k === 0 && <span className="ml-2 font-sans text-[10px] text-muted">main</span>}
                </button>
              ))}
            </div>
          </div>
          <div className="rounded-2xl border border-line bg-card p-4 text-sm text-muted">
            <div className="mb-1 text-ink">How to study it</div>
            <ol className="list-decimal space-y-1 pl-5">
              <li>Find the case on the cube: what makes it this case?</li>
              <li>Go through it move by move, doing each move on your cube.</li>
              <li>Watch it at full speed, then do it 5 times without looking.</li>
            </ol>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => goCase(idx - 1)} disabled={idx === 0}>← Case</Button>
            {isStudied ? (
              <span className="flex items-center px-2 text-sm text-lime" data-testid="studied-badge">Studied ✓ (in your reviews)</span>
            ) : (
              <Button variant="primary" onClick={() => void studyAndNext()} data-testid="mark-studied">I&apos;ve studied it: add to quizzes</Button>
            )}
            <Button onClick={() => goCase(idx + 1)} disabled={idx === cases.length - 1}>Case →</Button>
          </div>
          {c.stage === "lbl" && (
            <p className="text-xs text-muted">The cross comes before these steps: learn and practise it in <Link href="/learn" className="underline">Learn</Link> and the <Link href="/learn/cross-lab" className="underline">Cross Lab</Link>.</p>
          )}
        </div>
      </div>
    </div>
  );
}
