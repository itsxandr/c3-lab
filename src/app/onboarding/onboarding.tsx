"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLiveQuery } from "dexie-react-hooks";
import { Button } from "@/components/ui/modal";
import { CaseView } from "@/components/training/case-view";
import { CaseThumb } from "@/components/training/case-thumb";
import { BottomColorPicker } from "@/components/cube/bottom-color-picker";
import { ALL_SETS } from "@/data/algorithms";
import { invertAlg } from "@/engines/cube-engine";
import { checkCaseAlg, goalForCase } from "@/engines/cube-engine/case-check";
import { caseById } from "@/engines/training-engine";
import { averageOf, effectiveMs } from "@/engines/timer-engine";
import {
  CROSS_OPTIONS, F2L_OPTIONS, GOAL_PRESETS, LEVEL_BUCKETS, pickTestCases, resolveClaims,
  type ClaimResult, type CrossLevel, type F2lLevel, type Profile,
} from "@/engines/coach-engine/profile";
import { db, saveOnboarding } from "@/lib/database";
import { CORE_SETS, trackFor } from "@/engines/training-engine/curriculum";

/** Sets offered on the "which algorithms do you know" step: the method's own first-two-layers set, never the other one. */
function setsFor(f2l: F2lLevel) {
  const ids = f2l === "layer-by-layer" ? ["lbl", "2lk-oll", "2lk-pll", "pll", "oll"] : ["2lk-oll", "2lk-pll", "pll", "oll", "f2l"];
  return ids.map((id) => ALL_SETS.find((s) => s.id === id)!);
}
const STEPS = ["Goal", "Your level", "Skills", "Algorithms", "Test", "Plan"];

function nearestBucket(ms: number) {
  return LEVEL_BUCKETS.reduce((a, b) => (Math.abs(b.ms - ms) < Math.abs(a.ms - ms) ? b : a));
}

export function Onboarding() {
  const router = useRouter();
  const existing = useLiveQuery(() => db().profile.toArray(), []);
  const solves = useLiveQuery(() => db().solves.orderBy("createdAt").toArray(), []);
  const [step, setStep] = useState(0);
  const [goalMs, setGoalMs] = useState(20000);
  const [customGoal, setCustomGoal] = useState("");
  const [bucket, setBucket] = useState<number | null>(null);
  const [cross, setCross] = useState<CrossLevel>("basic");
  const [f2l, setF2l] = useState<F2lLevel>("basic");
  const [claimed, setClaimed] = useState<string[]>([]);
  const [minutes, setMinutes] = useState(35);
  const [tests, setTests] = useState<string[]>([]);
  const [results, setResults] = useState<Record<string, boolean>>({});
  const [typed, setTyped] = useState<Record<string, string>>({});
  const [skipTest, setSkipTest] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [setTabRaw, setSetTab] = useState<string | null>(null);
  const SETS = useMemo(() => setsFor(f2l), [f2l]);
  const setTab = SETS.some((s) => s.id === setTabRaw) ? setTabRaw! : SETS[0].id;
  // claims only count for sets that fit the chosen method (switching method hides the other F2L set)
  const visibleClaims = useMemo(() => claimed.filter((id) => SETS.some((s) => s.cases.some((c) => c.id === id))), [claimed, SETS]);

  // Prefill from a previous profile (redo) or from real solves already recorded.
  useEffect(() => {
    if (loaded || !existing || !solves) return;
    const p = existing[0];
    const t = setTimeout(() => {
      if (p) {
        setGoalMs(p.goalMs);
        if (p.startAvgMs) setBucket(nearestBucket(p.startAvgMs).ms);
        setCross(p.cross);
        setF2l(p.f2l);
        setClaimed(p.claimed);
        setMinutes(p.dailyMinutes);
      } else if (solves.length >= 5) {
        const avg = averageOf(solves.slice(-12), Math.min(12, solves.length)) ?? solves.reduce((s, x) => s + effectiveMs(x), 0) / solves.length;
        if (Number.isFinite(avg)) setBucket(nearestBucket(avg).ms);
      }
      setLoaded(true);
    }, 0);
    return () => clearTimeout(t);
  }, [existing, solves, loaded]);

  const setOf = (id: string) => SETS.find((s) => s.cases.some((c) => c.id === id))?.id ?? "";
  const toggle = (id: string) => setClaimed((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]));
  const toggleSet = (setId: string, on: boolean) => {
    const ids = SETS.find((s) => s.id === setId)!.cases.map((c) => c.id);
    setClaimed((c) => (on ? [...new Set([...c, ...ids])] : c.filter((x) => !ids.includes(x))));
  };

  const tested: ClaimResult[] = tests.filter((id) => id in results).map((id) => ({ caseId: id, ok: results[id] }));
  const resolution = useMemo(() => resolveClaims(visibleClaims, skipTest ? [] : tested), [visibleClaims, tested, skipTest]);
  const startAvg = bucket;

  const startTest = () => {
    setSkipTest(false);
    setResults({});
    setTyped({});
    setTests(pickTestCases(visibleClaims, setOf, 5));
    setStep(4);
  };

  const check = async (id: string) => {
    const c = caseById(id)!;
    const r = await checkCaseAlg(c.setup ?? invertAlg(c.algs[0]), typed[id] ?? "", goalForCase(c.stage, c.group));
    setResults((x) => ({ ...x, [id]: r.ok }));
  };

  const finish = async () => {
    // sets outside the method that the user claimed cases from are added to their training
    const core = CORE_SETS[trackFor({ f2l })];
    const fromClaims = SETS.filter((s) => !core.includes(s.id) && s.cases.some((c) => visibleClaims.includes(c.id))).map((s) => s.id);
    const optIn = [...new Set([...(existing?.[0]?.optIn ?? []), ...fromClaims])].filter((id) => !core.includes(id));
    const profile: Profile = {
      id: "me", completedAt: Date.now(), updatedAt: Date.now(), startAvgMs: startAvg, goalMs, cross, f2l, dailyMinutes: minutes,
      claimed: visibleClaims, proved: tests.filter((id) => results[id]), optIn,
    };
    await saveOnboarding(profile, resolution.memorized, resolution.learning);
    router.push("/");
  };

  const next = () => setStep((s) => s + 1);
  const back = () => setStep((s) => Math.max(0, s - 1));
  const goalOk = goalMs >= 5000 && goalMs <= 120000;
  const canNext = [goalOk, bucket !== null, true, true, true, true][step];

  return (
    <div className="flex flex-col gap-6" data-testid="onboarding">
      <header>
        <h1 className="text-3xl font-semibold tracking-tight">Set up your training</h1>
        <p className="mt-1 text-sm text-muted">A few questions and a short test, so your plan starts where you actually are. Takes about two minutes. You can redo it any time from Settings.</p>
        <ol className="mt-4 flex flex-wrap gap-2 text-xs">
          {STEPS.map((s, i) => (
            <li key={s} className={`rounded-full border px-3 py-1 ${i === step ? "border-lime text-lime" : i < step ? "border-lime-dim text-silver" : "border-line text-muted"}`}>{i + 1}. {s}</li>
          ))}
        </ol>
      </header>

      {step === 0 && (
        <section className="rounded-2xl border border-line bg-card p-6">
          <h2 className="mb-1 text-lg font-medium">What is your goal?</h2>
          <p className="mb-4 text-sm text-muted">Your average time target. The road and plan are built around it.</p>
          <div className="flex flex-wrap gap-2">
            {GOAL_PRESETS.map((g) => (
              <button key={g.ms} onClick={() => { setGoalMs(g.ms); setCustomGoal(""); }} data-testid={`goal-${g.ms / 1000}`} className={`rounded-xl border px-4 py-2 ${goalMs === g.ms && !customGoal ? "border-lime text-lime" : "border-line text-silver"}`}>{g.label}</button>
            ))}
            <label className="flex items-center gap-2 text-sm text-muted">
              or custom
              <input value={customGoal} onChange={(e) => { setCustomGoal(e.target.value); const v = parseFloat(e.target.value); if (v > 0) setGoalMs(Math.round(v * 1000)); }} placeholder="seconds" inputMode="decimal" className="w-24 rounded border border-line bg-card-2 px-2 py-1 text-silver" aria-label="Custom goal in seconds" />
            </label>
          </div>
          {!goalOk && <p className="mt-3 text-sm text-red-400">Pick a goal between 5 and 120 seconds.</p>}
        </section>
      )}

      {step === 1 && (
        <section className="rounded-2xl border border-line bg-card p-6">
          <h2 className="mb-1 text-lg font-medium">What is your average solve time now?</h2>
          <p className="mb-4 text-sm text-muted">
            A rough guess is fine. As soon as you record solves in the timer, your real times replace this.
            {solves && solves.length >= 5 && " We pre-selected a bucket from your recorded solves."}
          </p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {LEVEL_BUCKETS.map((b) => (
              <button key={b.ms} onClick={() => setBucket(b.ms)} data-testid={`level-${b.ms}`} className={`rounded-xl border px-3 py-2 text-sm ${bucket === b.ms ? "border-lime text-lime" : "border-line text-silver"}`}>{b.label}</button>
            ))}
          </div>
          <p className="mt-4 text-sm text-muted">Not sure? Pick the closest, then do 12 solves in the <Link href="/timer" className="underline">timer</Link>: your plan switches to real data automatically.</p>
        </section>
      )}

      {step === 2 && (
        <section className="flex flex-col gap-6 rounded-2xl border border-line bg-card p-6">
          <div>
            <h2 className="mb-1 text-lg font-medium">Which colour do you solve on the bottom?</h2>
            <p className="mb-3 text-sm text-muted">All pictures follow this, so the cases look like what is on your cube. You can switch later in Settings or the 3D Lab.</p>
            <BottomColorPicker />
          </div>
          <div>
            <h2 className="mb-2 text-lg font-medium">How is your cross?</h2>
            <div className="flex flex-col gap-2">
              {CROSS_OPTIONS.map((o) => (
                <button key={o.id} onClick={() => setCross(o.id)} data-testid={`cross-${o.id}`} className={`rounded-xl border px-4 py-3 text-left ${cross === o.id ? "border-lime" : "border-line"}`}>
                  <div className={cross === o.id ? "text-lime" : ""}>{o.label}</div><div className="text-xs text-muted">{o.hint}</div>
                </button>
              ))}
            </div>
          </div>
          <div>
            <h2 className="mb-2 text-lg font-medium">How do you solve the first two layers?</h2>
            <div className="flex flex-col gap-2">
              {F2L_OPTIONS.map((o) => (
                <button key={o.id} onClick={() => setF2l(o.id)} data-testid={`f2l-${o.id}`} className={`rounded-xl border px-4 py-3 text-left ${f2l === o.id ? "border-lime" : "border-line"}`}>
                  <div className={f2l === o.id ? "text-lime" : ""}>{o.label}</div><div className="text-xs text-muted">{o.hint}</div>
                </button>
              ))}
            </div>
          </div>
        </section>
      )}

      {step === 3 && (
        <section className="rounded-2xl border border-line bg-card p-6">
          <h2 className="mb-1 text-lg font-medium">Which algorithms do you already know?</h2>
          <p className="mb-4 text-sm text-muted">
            No need to know the names. Last-layer pictures are the top layer seen from above; {f2l === "layer-by-layer" ? "first-two-layers" : "F2L"} pictures are the whole cube laid flat, with the
            slot to solve at front-right. Everything uses your bottom colour. Tap the ones where you would instinctively know what to do, and hover for the moves. You will be tested on a few next, so leave off any you only half know.
          </p>
          <div className="mb-4 flex flex-wrap gap-2">
            {SETS.map((s) => {
              const n = s.cases.filter((c) => claimed.includes(c.id)).length;
              return (
                <button key={s.id} onClick={() => setSetTab(s.id)} data-testid={`tab-${s.id}`} className={`rounded-full border px-3 py-1 text-sm ${setTab === s.id ? "border-lime text-lime" : "border-line text-silver"}`}>
                  {s.label} <span className="text-muted" data-testid={`known-${s.id}`}>{n}/{s.cases.length}</span>
                </button>
              );
            })}
          </div>
          {SETS.filter((s) => s.id === setTab).map((s) => (
            <div key={s.id}>
              <div className="mb-3 flex items-center gap-3 text-xs">
                <button onClick={() => toggleSet(s.id, true)} className="text-silver underline" data-testid={`all-${s.id}`}>I know all of these</button>
                <button onClick={() => toggleSet(s.id, false)} className="text-muted underline">None</button>
              </div>
              {[...new Set(s.cases.map((c) => c.group ?? ""))].map((g) => (
                <div key={g} className="mb-4">
                  {g && s.cases.some((c) => c.group !== g) && <div className="mb-2 text-xs uppercase tracking-widest text-muted">{g}</div>}
                  <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-5" data-testid="alg-grid">
                    {s.cases.filter((c) => (c.group ?? "") === g).map((c) => {
                      const on = claimed.includes(c.id);
                      return (
                        <button key={c.id} onClick={() => toggle(c.id)} aria-pressed={on} aria-label={c.name} title={`${c.name}: ${c.algs[0]}`} data-testid="alg-pick" className={`rounded-xl border p-2 text-left ${on ? "border-lime bg-card-2" : "border-line"}`}>
                          <CaseThumb c={c} />
                          <div className={`mt-1 truncate text-xs ${on ? "text-lime" : "text-muted"}`}>{on ? "✓ " : ""}{c.name}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          ))}
        </section>
      )}

      {step === 4 && (
        <section className="rounded-2xl border border-line bg-card p-6">
          <h2 className="mb-1 text-lg font-medium">Quick test</h2>
          {tests.length === 0 || skipTest ? (
            <p className="text-sm text-muted">{visibleClaims.length === 0 ? "You didn't pick any algorithms, so there is nothing to test. You'll learn them from the start." : "Test skipped. Your algorithms will start as “learning” and move up as you review them."}</p>
          ) : (
            <>
              <p className="mb-4 text-sm text-muted">Type the algorithm for each case. Any correct algorithm counts, and a U turn before or after is fine. Pass 4 of 5 and we trust the rest of your list.</p>
              <div className="flex flex-col gap-5">
                {tests.map((id) => {
                  const c = caseById(id)!;
                  const done = id in results;
                  return (
                    <div key={id} className="grid gap-4 sm:grid-cols-[140px_1fr]" data-testid="test-case">
                      <CaseView c={c} setup={c.setup ?? invertAlg(c.algs[0])} className="w-[140px] max-w-full" />
                      <div>
                        <div className="font-medium">{c.stage === "lbl" ? "Beginner" : c.stage.toUpperCase()} · {c.name}</div>
                        <input value={typed[id] ?? ""} onChange={(e) => setTyped((t) => ({ ...t, [id]: e.target.value }))} onKeyDown={(e) => e.key === "Enter" && void check(id)} disabled={done} placeholder="R U R' U' …" aria-label={`Algorithm for ${c.name}`} className="mt-2 w-full rounded border border-line bg-card-2 p-2 font-mono text-sm" />
                        <div className="mt-2 flex items-center gap-3">
                          {!done && <Button variant="primary" onClick={() => void check(id)}>Check</Button>}
                          {done && <span className={results[id] ? "text-lime" : "text-red-400"} data-testid="test-result">{results[id] ? "Correct" : "Not quite, so this one starts as learning."}</span>}
                          {!done && <button onClick={() => setResults((r) => ({ ...r, [id]: false }))} className="text-xs text-muted underline">I forgot it</button>}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
              <p className="mt-4 text-sm text-muted">{tested.length}/{tests.length} answered</p>
            </>
          )}
        </section>
      )}

      {step === 5 && (
        <section className="flex flex-col gap-4 rounded-2xl border border-line bg-card p-6" data-testid="summary">
          <h2 className="text-lg font-medium">Your starting point</h2>
          <ul className="space-y-1 text-sm">
            <li>Goal: <b>Sub-{+(goalMs / 1000).toFixed(1)}</b>, from about <b>{LEVEL_BUCKETS.find((b) => b.ms === startAvg)?.label ?? "?"}</b> now.</li>
            <li>Cross: {CROSS_OPTIONS.find((o) => o.id === cross)!.label}. F2L: {F2L_OPTIONS.find((o) => o.id === f2l)!.label}.</li>
            <li>Algorithms: <b>{resolution.memorized.length}</b> start as memorized, <b>{resolution.learning.length}</b> as learning
              {resolution.passRate !== null && <> (test {Math.round(resolution.passRate * 100)}%{resolution.trusted ? ", so your list is trusted" : ", so only the ones you proved are counted"})</>}.
            </li>
          </ul>
          <label className="text-sm text-muted">How long can you practise on a typical day?
            <select value={minutes} onChange={(e) => setMinutes(+e.target.value)} className="ml-2 rounded border border-line bg-card-2 px-2 py-1 text-silver" data-testid="daily-minutes">
              {[10, 20, 35, 45, 60, 90].map((m) => <option key={m} value={m}>{m} min</option>)}
            </select>
          </label>
          <Button variant="primary" onClick={() => void finish()} data-testid="finish">Save and build my plan</Button>
        </section>
      )}

      <footer className="flex items-center gap-3">
        {step > 0 && <Button onClick={back}>Back</Button>}
        {step === 3 && <Button variant="primary" onClick={visibleClaims.length ? startTest : () => { setTests([]); setStep(5); }} data-testid="to-test">{visibleClaims.length ? "Next: quick test" : "Next"}</Button>}
        {step === 4 && tests.length > 0 && !skipTest && tested.length < tests.length && <Button onClick={() => { setSkipTest(true); }}>Skip the test</Button>}
        {step === 4 && (tests.length === 0 || skipTest || tested.length === tests.length) && <Button variant="primary" onClick={next} data-testid="after-test">Next</Button>}
        {step !== 3 && step !== 4 && step < 5 && <Button variant="primary" onClick={next} disabled={!canNext} data-testid="next">Next</Button>}
        <Link href="/" className="ml-auto text-sm text-muted underline">Skip setup for now</Link>
      </footer>
    </div>
  );
}
