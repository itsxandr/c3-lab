"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Grade } from "ts-fsrs";
import { Button } from "@/components/ui/modal";
import { ALL_CASES, type AlgorithmCase } from "@/data/algorithms";
import { invertAlg } from "@/engines/cube-engine";
import { Alg } from "cubing/alg";
import { checkCaseAlg, goalForCase, normalizeNotation } from "@/engines/cube-engine/case-check";
import { Rating, type Skill } from "@/engines/retention-engine";
import { GRADE_LABELS, presentCase, recognitionOptions, suggestGrade, type QueueItem } from "@/engines/training-engine";
import { formatMs } from "@/engines/timer-engine";
import { recordReview } from "@/lib/database";
import { caseSetupScramble } from "@/engines/scramble-engine";
import { CaseView } from "./case-view";
import { CaseThumb } from "./case-thumb";
import { hintLadder, stageLabel, studyNotes } from "@/engines/training-engine/help";

const GRADES: Grade[] = [Rating.Again, Rating.Hard, Rating.Good, Rating.Easy];

interface Result {
  correct: boolean;
  ms: number;
  detail?: string;
  /** what the user typed (recall), shown next to the stored algorithm */
  typed?: string;
  /** the algorithm was shown in full: counts as a lapse */
  peeked?: boolean;
  /** hints were used: grade is capped at Hard */
  hinted?: boolean;
}

/** What the user looked at during the current item. */
interface Peek { i: number; full: boolean; hints: number }

/** Same moves as one of the stored algorithms, ignoring spacing and notation style. */
function sameAlg(stored: string[], alg: string) {
  const norm = (a: string) => { try { return new Alg(normalizeNotation(a)).experimentalSimplify({ cancel: true }).toString(); } catch { return a; } };
  return stored.some((s) => norm(s) === norm(alg));
}

function label(c: AlgorithmCase) {
  return `${stageLabel(c.stage)} · ${c.name}`;
}

export function ReviewSession({ items, studied, onDone }: { items: QueueItem[]; studied?: Set<string>; onDone: (graded: number) => void }) {
  const [i, setI] = useState(0);
  const [graded, setGraded] = useState(0);
  const item = items[i];
  const c = useMemo(() => ALL_CASES.find((x) => x.id === item?.caseId), [item]);
  const setup = useMemo(() => (c ? presentCase(c) : ""), [c, i]); // eslint-disable-line react-hooks/exhaustive-deps
  const [result, setResult] = useState<Result | null>(null);
  const [peek, setPeek] = useState<Peek>({ i: -1, full: false, hints: 0 });
  const [studiedStep, setStudiedStep] = useState(-1);
  const now = peek.i === i ? peek : { i, full: false, hints: 0 };
  const showPeek = () => setPeek({ ...now, i, full: true });
  const moreHint = () => setPeek({ ...now, i, hints: now.hints + 1 });
  // First recall / execution card of a case the user never went through in study mode: a short study step.
  const needsStudy = !!item && item.isNew && item.skill !== "recognition" && studiedStep !== i && !studied?.has(item.caseId);
  const answer = (r: Result) =>
    setResult(
      now.full
        ? { ...r, correct: false, peeked: true, detail: "You looked at the algorithm, so this counts as a lapse and it will come back soon. Do it a few times to lock it in." }
        : { ...r, hinted: now.hints > 0, detail: now.hints > 0 && r.correct ? `${r.detail ? r.detail + " " : ""}Used ${now.hints} hint${now.hints > 1 ? "s" : ""}, so the grade is capped at Hard.` : r.detail },
    );
  const [execSetup, setExecSetup] = useState<{ i: number; s: string } | null>(null);
  const viewSetup = execSetup && execSetup.i === i ? execSetup.s : setup;

  const next = useCallback(() => {
    setResult(null);
    if (i + 1 >= items.length) onDone(graded + 1);
    else setI(i + 1);
  }, [i, items.length, onDone, graded]);

  const grade = useCallback(
    async (g: Grade) => {
      if (!item || !result) return;
      await recordReview({ caseId: item.caseId, skill: item.skill, grade: g, ms: Math.round(result.ms), mistakes: result.correct ? 0 : 1 });
      setGraded((n) => n + 1);
      next();
    },
    [item, result, next],
  );

  let suggested = c && result ? suggestGrade(item.skill, c, result.correct, result.ms) : null;
  if (suggested && result?.hinted && suggested > Rating.Hard) suggested = Rating.Hard;
  if (suggested && result?.peeked) suggested = Rating.Again;
  const showDemo = now.full || needsStudy || (!!result && !result.correct);

  // grade keys once answered: 1-4, Enter = suggested
  useEffect(() => {
    if (!result) return;
    const k = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === "INPUT") return;
      const n = Number(e.key);
      if (n >= 1 && n <= 4) grade(GRADES[n - 1]);
      else if (e.key === "Enter" && suggested) grade(suggested);
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [result, grade, suggested]);

  if (!item || !c) return null;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
      <div className="max-h-[70vh]">
        {showDemo ? (
          // canonical angle so the algorithm solves the picture exactly as written
          <CaseView key={`${i}-demo`} c={c} setup={c.setup ?? invertAlg(c.algs[0])} alg={c.algs[0]} controls tempo={0.8} />
        ) : (
          <CaseView key={`${i}`} c={c} setup={viewSetup} />
        )}
      </div>
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between text-sm text-muted">
          <span className="uppercase tracking-widest">{item.skill}{item.isNew && <span className="ml-2 rounded bg-lime px-1.5 text-[10px] text-black">NEW</span>}</span>
          <span>{i + 1} / {items.length}</span>
        </div>
        {!result && needsStudy && (
          <div className="flex flex-col gap-3 rounded-2xl border border-lime-dim bg-card p-4" data-testid="study">
            <div className="text-xs uppercase tracking-widest text-lime">New · study first</div>
            <div className="font-medium">{label(c)}</div>
            <p className="text-sm text-muted" data-testid="study-look">Look at: {studyNotes(c).look}</p>
            <p className="text-sm text-muted" data-testid="study-technique">{studyNotes(c).technique}</p>
            <div className="flex flex-col gap-1">
              {c.algs.map((a, k) => <div key={a} className={`font-mono text-sm ${k === 0 ? "text-silver" : "text-muted"}`}>{a}</div>)}
            </div>
            <div className="flex items-center gap-3">
              <CaseThumb c={c} className="w-24 shrink-0" />
              <p className="text-xs text-muted">{c.stage === "f2l" || c.stage === "lbl" ? "Flat view of the cube: the pair to solve is in the front-right slot." : "Top view: what you see looking down at the last layer."} Watch the cube on the left, try it with your hands, then continue.</p>
            </div>
            <Button variant="primary" onClick={() => setStudiedStep(i)} data-testid="study-done">I&apos;ve studied it, test me</Button>
          </div>
        )}
        {!result && !needsStudy && item.skill === "recognition" && <Recognition key={i} c={c} onAnswer={setResult} />}
        {!result && !needsStudy && item.skill === "recall" && <Recall key={i} c={c} setup={setup} onAnswer={answer} hints={now.hints} full={now.full} onHint={moreHint} onShow={showPeek} />}
        {!result && !needsStudy && item.skill === "execution" && <Execution key={i} c={c} onAnswer={answer} onSetup={(s) => setExecSetup({ i, s })} full={now.full} onShow={showPeek} />}
        {result && (
          <div className="rounded-2xl border border-line bg-card p-4">
            <div className={`text-lg font-semibold ${result.correct ? "text-lime" : "text-danger"}`}>{result.correct ? "Correct" : "Not quite"} · {formatMs(result.ms)}s</div>
            {result.detail && <p className="mt-1 text-sm text-muted">{result.detail}</p>}
            {result.typed !== undefined && (
              <div className="mt-3 text-sm">
                <span className="text-muted">You typed </span>
                <span data-testid="typed-alg" className="font-mono text-silver">{result.typed || "(nothing)"}</span>
              </div>
            )}
            <div className="mt-3 text-sm">{label(c)}</div>
            <div className="font-mono text-sm text-silver">{c.algs[0]}</div>
            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {GRADES.map((g, k) => (
                <Button key={g} variant={g === suggested ? "primary" : "ghost"} onClick={() => grade(g)}>
                  {GRADE_LABELS[g]} <span className="text-[10px] opacity-60">{k + 1}</span>
                </Button>
              ))}
            </div>
            <p className="mt-2 text-xs text-muted">Enter accepts the suggested grade.</p>
          </div>
        )}
      </div>
    </div>
  );
}

function useStartTime() {
  const t = useRef(0);
  useEffect(() => {
    t.current = performance.now();
  }, []);
  return t;
}

function Recognition({ c, onAnswer }: { c: AlgorithmCase; onAnswer: (r: Result) => void }) {
  const opts = useMemo(() => recognitionOptions(c, ALL_CASES), [c]); // distractors come from the same set only
  const start = useStartTime();
  const answer = useCallback(
    (o: AlgorithmCase) => onAnswer({ correct: o.id === c.id, ms: performance.now() - start.current, detail: o.id === c.id ? undefined : `You picked ${o.name}.` }),
    [c, onAnswer, start],
  );
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const n = Number(e.key);
      if (n >= 1 && n <= opts.length) answer(opts[n - 1]);
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [opts, answer]);
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm text-muted">Which algorithm solves this case? Names are shown small; pick by the moves you know. (keys 1–4)</p>
      {opts.map((o, k) => (
        <Button key={o.id} onClick={() => answer(o)} className="text-left">
          <span className="mr-2 text-muted">{k + 1}</span>
          <span className="font-mono text-xs text-silver" data-testid="rec-alg">{o.algs[0]}</span>
          <span className="ml-2 text-xs text-muted">{o.name}{o.group && ` · ${o.group}`}</span>
        </Button>
      ))}
    </div>
  );
}

function Recall({ c, setup, onAnswer, hints, full, onHint, onShow }: { c: AlgorithmCase; setup: string; onAnswer: (r: Result) => void; hints: number; full: boolean; onHint: () => void; onShow: () => void }) {
  const ladder = hintLadder(c);
  const shown = ladder[Math.min(hints, ladder.length) - 1] ?? "";
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const start = useStartTime();
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        const ms = performance.now() - start.current;
        const r = await checkCaseAlg(setup, text, goalForCase(c.stage, c.group));
        setBusy(false);
        onAnswer({
          correct: r.ok,
          ms,
          typed: r.alg,
          detail: r.ok
            ? sameAlg(c.algs, r.alg) ? undefined : "Different from the stored algorithm, but it works on the cube."
            : r.reason === "invalid-notation"
              ? "That isn't valid notation."
              : `That algorithm doesn't solve this case. ${r.miss}`.trim(),
        });
      }}
    >
      <p className="text-sm text-muted">Type the algorithm for <b className="text-ink">{label(c)}</b> (from this angle, or any angle: a U turn before is allowed).</p>
      <input autoFocus value={text} onChange={(e) => setText(e.target.value)} placeholder="R U R' U' …" className="rounded-lg border border-line bg-card-2 px-3 py-2 font-mono" />
      <div className="flex gap-2">
        <Button variant="primary" type="submit" disabled={busy}>Check</Button>
        <Button type="button" onClick={onHint} disabled={full || hints >= ladder.length} data-testid="hint">{hints === 0 ? "Hint" : "More hint"}</Button>
        <Button type="button" onClick={onShow} disabled={full} data-testid="show-alg">Show algorithm</Button>
      </div>
      {(hints > 0 || full) && (
        <div className="rounded-lg border border-line bg-card-2 p-3 font-mono text-sm text-silver" data-testid="hint-text">
          {full ? c.algs.join("   ·   ") : shown}
          <div className="mt-1 font-sans text-xs text-muted">{full ? "Shown in full: this review counts as a lapse. You can still type it to practise." : "First a note on how to recognise it, then the opening moves (standard angle). Using hints caps the grade at Hard."}</div>
        </div>
      )}
      <button type="button" className="self-start text-xs text-muted underline" onClick={() => onAnswer({ correct: false, ms: performance.now() - start.current, detail: "Skipped." })}>I don&apos;t know (skip)</button>
    </form>
  );
}

function Execution({ c, onAnswer, onSetup, full, onShow }: { c: AlgorithmCase; onAnswer: (r: Result) => void; onSetup: (s: string) => void; full: boolean; onShow: () => void }) {
  const [phase, setPhase] = useState<"wait" | "run" | "done">("wait");
  const [scramble, setScramble] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    caseSetupScramble(c.id).then((s) => {
      if (cancelled) return;
      setScramble(s);
      onSetup(s);
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [c.id]);
  const [t0, setT0] = useState(0);
  const [ms, setMs] = useState(0);
  const [now, setNow] = useState(0);
  useEffect(() => {
    if (phase !== "run") return;
    let raf = 0;
    const loop = () => {
      setNow(performance.now());
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [phase]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.code !== "Space" || e.repeat) return;
      e.preventDefault();
      if (phase === "wait") {
        setT0(e.timeStamp);
        setPhase("run");
      } else if (phase === "run") {
        setMs(e.timeStamp - t0);
        setPhase("done");
      }
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [phase, t0]);
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted">Apply this setup to a solved cube (white bottom, green front):</p>
      <p data-testid="exec-setup" className="font-mono text-silver">{scramble ?? "…"}</p>
      <p className="text-sm text-muted">That&apos;s <b className="text-ink">{label(c)}</b>. Press <kbd className="rounded bg-card-2 px-1">Space</kbd>, execute from memory, and press Space again.</p>
      <div className="tabular text-center text-6xl font-semibold">{formatMs(phase === "run" ? now - t0 : ms)}</div>
      {phase !== "done" && (
        <div className="flex flex-col gap-2">
          <Button onClick={onShow} disabled={full} data-testid="show-alg">Don&apos;t remember it? Show algorithm</Button>
          {full && (
            <div className="rounded-lg border border-line bg-card-2 p-3 font-mono text-sm text-silver" data-testid="hint-text">
              {c.algs.map((a) => <div key={a}>{a}</div>)}
              <div className="mt-1 font-sans text-xs text-muted">{studyNotes(c).technique}</div>
              <div className="mt-1 font-sans text-xs text-muted">Shown in full: this review counts as a lapse. Watch it on the cube, then do it with the timer to practise.</div>
            </div>
          )}
        </div>
      )}
      {phase === "done" && (
        <div className="grid grid-cols-2 gap-2">
          <Button variant="primary" onClick={() => onAnswer({ correct: true, ms })}>Clean execution</Button>
          <Button onClick={() => onAnswer({ correct: false, ms, detail: "Marked as a mistake." })}>Made a mistake</Button>
        </div>
      )}
    </div>
  );
}

export function skillLabel(s: Skill) {
  return s === "recognition" ? "Recognition" : s === "recall" ? "Recall" : "Execution";
}
