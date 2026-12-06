"use client";
import { useEffect, useMemo, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Button } from "@/components/ui/modal";
import { ALL_CASES, type AlgorithmCase } from "@/data/algorithms";
import { invertAlg } from "@/engines/cube-engine";
import { retrievability, type Skill } from "@/engines/retention-engine";
import { buildQueue, SKILLS, type QueueItem } from "@/engines/training-engine";
import { db, setLearning } from "@/lib/database";
import { CaseView } from "./case-view";
import { ReviewSession, skillLabel } from "./review-session";
import { useTrainingSets } from "./sets";

export function TrainingView() {
  const sets = useTrainingSets();
  const userAlgsQ = useLiveQuery(() => db().userAlgorithms.toArray(), []);
  const userAlgs = useMemo(() => userAlgsQ ?? [], [userAlgsQ]);
  const cardsQ = useLiveQuery(() => db().reviewCards.toArray(), []);
  const cards = useMemo(() => cardsQ ?? [], [cardsQ]);
  // one lookup table instead of scanning every card for each cell of the case tables
  const cardAt = useMemo(() => new Map(cards.map((x) => [`${x.caseId}|${x.skill}`, x.card])), [cards]);
  const [session, setSession] = useState<QueueItem[] | null>(null);
  const [guided, setGuided] = useState<string | null>(null);
  const [summary, setSummary] = useState<number | null>(null);
  const [newLimit, setNewLimit] = useState(10);

  const learning = useMemo(() => userAlgs.filter((u) => u.status !== "unlearned").map((u) => u.caseId), [userAlgs]);
  const statusOf = (id: string) => userAlgs.find((u) => u.caseId === id)?.status ?? "unlearned";
  const [now, setNow] = useState(0);
  useEffect(() => {
    const first = setTimeout(() => setNow(Date.now()), 0);
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, []);
  const queueFor = (skills?: Skill[]) => buildQueue({ learning, cards, now, newLimit, skills });
  const { counts, mixed } = useMemo(() => {
    const q = (skills?: Skill[]) => buildQueue({ learning, cards, now, newLimit, skills });
    return { counts: Object.fromEntries(SKILLS.map((s) => [s, q([s]).length])) as Record<Skill, number>, mixed: q() };
  }, [learning, cards, now, newLimit]);

  if (session)
    return (
      <div className="mx-auto max-w-6xl">
        <div className="mb-4 flex items-center justify-between">
          <h1 className="text-2xl font-semibold">Review session</h1>
          <Button onClick={() => { setSession(null); setNow(Date.now()); }}>End session</Button>
        </div>
        <ReviewSession items={session} onDone={(n) => { setSummary(n); setSession(null); setNow(Date.now()); }} />
      </div>
    );

  if (guided) return <Guided caseId={guided} onClose={() => setGuided(null)} learning={learning.includes(guided)} />;

  return (
    <div className="mx-auto max-w-6xl flex flex-col gap-6">
      <header>
        <h1 className="text-3xl font-semibold tracking-tight">Training</h1>
        <p className="text-sm text-muted">Spaced repetition (FSRS). Recognition, recall and execution are scheduled separately.</p>
      </header>

      {summary !== null && <div className="rounded-xl border border-lime-dim bg-card p-4 text-sm">Session complete: {summary} reviews recorded.</div>}

      <section className="grid gap-3 grid-cols-2 md:grid-cols-4 md:gap-4">
        <StartCard title="Mixed review" desc="Everything due, shuffled" n={mixed.length} onStart={() => setSession(mixed)} primary />
        {SKILLS.map((s) => (
          <StartCard key={s} title={skillLabel(s)} desc={s === "recognition" ? "Name the case on sight" : s === "recall" ? "Type the algorithm" : "Time it on your cube"} n={counts[s]} onStart={() => setSession(queueFor([s]))} />
        ))}
      </section>
      <label className="flex items-center gap-3 text-sm text-muted">
        New cards per session
        <input type="number" min={0} max={50} value={newLimit} onChange={(e) => setNewLimit(Math.max(0, Math.min(50, +e.target.value || 0)))} className="w-16 rounded border border-line bg-card-2 px-2 py-1 text-ink" />
      </label>

      {learning.length === 0 && (
        <div className="rounded-2xl border border-dashed border-line p-6 text-sm text-muted">
          Nothing to review yet. Pick a set below to start learning. For your level, <b className="text-ink">2-Look OLL</b> and <b className="text-ink">2-Look PLL</b> come first.
        </div>
      )}

      {sets.map((set) => {
        const inSet = set.cases.filter((c) => learning.includes(c.id)).length;
        return (
          <section key={set.id} className="rounded-2xl border border-line bg-card p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-semibold">{set.label}</h2>
                <p className="text-xs text-muted">{inSet}/{set.cases.length} learning</p>
              </div>
              <div className="flex gap-2">
                {inSet < set.cases.length && <Button variant="primary" onClick={() => setLearning(set.cases.map((c) => c.id), true)}>Learn all</Button>}
                {inSet > 0 && <Button onClick={() => setLearning(set.cases.map((c) => c.id), false)}>Stop learning set</Button>}
              </div>
            </div>
            <div className="overflow-x-auto"><table className="tabular w-full text-sm">
              <thead className="text-xs text-muted">
                <tr>
                  <th className="text-left font-normal">Case</th>
                  <th className="text-left font-normal">Status</th>
                  {SKILLS.map((s) => <th key={s} className="hidden text-right font-normal sm:table-cell">{skillLabel(s)}</th>)}
                  <th />
                </tr>
              </thead>
              <tbody>
                {set.cases.map((c) => (
                  <tr key={c.id} className="border-t border-line">
                    <td className="py-1.5">{c.name}<span className="ml-2 hidden text-xs text-muted sm:inline">{c.group}</span></td>
                    <td><StatusPill s={statusOf(c.id)} /></td>
                    {SKILLS.map((s) => {
                      const card = cardAt.get(`${c.id}|${s}`);
                      return <td key={s} className="hidden text-right text-muted sm:table-cell">{card && card.reps > 0 ? `${Math.round(retrievability(card) * 100)}%` : "—"}</td>;
                    })}
                    <td className="text-right">
                      <button className="text-xs text-lime hover:underline" onClick={() => setGuided(c.id)}>guided</button>
                      {!learning.includes(c.id) && <button className="ml-3 text-xs text-muted hover:text-ink" onClick={() => setLearning([c.id], true)}>learn</button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table></div>
          </section>
        );
      })}
    </div>
  );
}

function StartCard({ title, desc, n, onStart, primary }: { title: string; desc: string; n: number; onStart: () => void; primary?: boolean }) {
  return (
    <div className="flex flex-col justify-between rounded-2xl border border-line bg-card p-4">
      <div>
        <div className="font-medium">{title}</div>
        <div className="text-xs text-muted">{desc}</div>
      </div>
      <div className="mt-4 flex items-center justify-between">
        <span className="tabular text-2xl font-semibold">{n}</span>
        <Button data-testid={`start-${title}`} variant={primary ? "primary" : "ghost"} disabled={n === 0} onClick={onStart}>Start</Button>
      </div>
    </div>
  );
}

const PILL: Record<string, string> = {
  unlearned: "text-muted",
  learning: "text-silver",
  recognized: "text-[#5aa9ff]",
  memorized: "text-lime-dim",
  consistent: "text-lime",
  mastered: "text-black bg-lime px-1.5 rounded",
};
export function StatusPill({ s }: { s: string }) {
  return <span className={`text-xs uppercase tracking-wider ${PILL[s] ?? ""}`}>{s}</span>;
}

function Guided({ caseId, onClose, learning }: { caseId: string; onClose: () => void; learning: boolean }) {
  const c = ALL_CASES.find((x) => x.id === caseId) as AlgorithmCase;
  const [tempo, setTempo] = useState(0.6);
  return (
    <div className="mx-auto grid max-w-6xl gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
      <CaseView c={c} setup={c.setup ?? invertAlg(c.algs[0])} alg={c.algs[0]} controls tempo={tempo} className="max-h-[70vh]" />
      <div className="flex flex-col gap-4">
        <Button onClick={onClose}>← Back</Button>
        <div className="rounded-2xl border border-line bg-card p-4">
          <div className="text-sm text-muted">Guided learning</div>
          <h2 className="text-xl font-semibold">{c.name}</h2>
          <p className="mt-2 font-mono text-silver">{c.algs[0]}</p>
          {c.recognition && <p className="mt-2 text-sm text-muted">{c.recognition}</p>}
          {c.algs.length > 1 && <p className="mt-2 text-xs text-muted">Alternatives: {c.algs.slice(1).join("  ·  ")}</p>}
          <ol className="mt-4 list-decimal space-y-1 pl-5 text-sm text-muted">
            <li>Press play and watch at slow speed; step with the arrow buttons.</li>
            <li>Do it on your cube along with the animation 5 times.</li>
            <li>Do it 5 times without looking, then add it to your reviews.</li>
          </ol>
        </div>
        <label className="text-sm text-muted">
          Speed {tempo.toFixed(2)}×
          <input type="range" min={0.2} max={2} step={0.1} value={tempo} onChange={(e) => setTempo(+e.target.value)} className="w-full accent-[#c6f432]" />
        </label>
        {!learning && <Button variant="primary" onClick={async () => { await setLearning([c.id], true); onClose(); }}>Add to my reviews</Button>}
      </div>
    </div>
  );
}


