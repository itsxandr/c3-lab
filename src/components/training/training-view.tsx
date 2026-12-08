"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import { Button } from "@/components/ui/modal";
import { ALL_SETS } from "@/data/algorithms";
import { retrievability, type Skill } from "@/engines/retention-engine";
import { buildQueue, SKILLS, type QueueItem } from "@/engines/training-engine";
import {
  activeCaseIds, activeSetIds, CORE_SETS, optionalSetIds, quizzableCaseIds, SET_BLURB, setsById, trackFor, type Track,
} from "@/engines/training-engine/curriculum";
import { db, setLearning, setSetOptIn } from "@/lib/database";
import { ReviewSession, skillLabel } from "./review-session";
import { StudyMode } from "./study-mode";

export function TrainingView() {
  const profileQ = useLiveQuery(() => db().profile.toArray(), []);
  const profile = profileQ?.[0] ?? null;
  const userAlgsQ = useLiveQuery(() => db().userAlgorithms.toArray(), []);
  const userAlgs = useMemo(() => userAlgsQ ?? [], [userAlgsQ]);
  const cardsQ = useLiveQuery(() => db().reviewCards.toArray(), []);
  const cards = useMemo(() => cardsQ ?? [], [cardsQ]);
  // one lookup table instead of scanning every card for each cell of the case tables
  const cardAt = useMemo(() => new Map(cards.map((x) => [`${x.caseId}|${x.skill}`, x.card])), [cards]);
  const [session, setSession] = useState<QueueItem[] | null>(null);
  const [study, setStudy] = useState<{ setId: string; caseId?: string } | null>(null);
  const [summary, setSummary] = useState<number | null>(null);
  const [newLimit, setNewLimit] = useState(10);

  const track = trackFor(profile);
  const active = useMemo(() => activeSetIds(profile), [profile]);
  const sets = useMemo(() => setsById(active), [active]);
  const optional = useMemo(() => setsById(optionalSetIds(track)).filter((s) => !active.includes(s.id)), [track, active]);
  const activeIds = useMemo(() => activeCaseIds(profile), [profile]);
  const learning = useMemo(() => quizzableCaseIds({ userAlgs, cardCaseIds: cards.map((x) => x.caseId), active: activeIds }), [userAlgs, cards, activeIds]);
  const studied = useMemo(() => new Set([...userAlgs.filter((u) => u.studiedAt != null).map((u) => u.caseId), ...learning]), [userAlgs, learning]);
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
  // deep link from the coach / Learn: /training?study=<caseId>
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("study");
    const set = id && ALL_SETS.find((s) => s.cases.some((c) => c.id === id));
    if (!set) return;
    const t = setTimeout(() => setStudy({ setId: set.id, caseId: id }), 0);
    return () => clearTimeout(t);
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
        <ReviewSession items={session} studied={studied} onDone={(n) => { setSummary(n); setSession(null); setNow(Date.now()); }} />
      </div>
    );

  if (study) {
    const set = ALL_SETS.find((s) => s.id === study.setId)!;
    return <StudyMode key={set.id} title={set.label} cases={set.cases} startId={study.caseId} studied={studied} onClose={() => { setStudy(null); window.history.replaceState(null, "", "/training"); }} />;
  }

  const firstToStudy = (setId: string) => {
    const set = ALL_SETS.find((s) => s.id === setId)!;
    return (set.cases.find((c) => !studied.has(c.id)) ?? set.cases[0]).id;
  };

  return (
    <div className="mx-auto max-w-6xl flex flex-col gap-6">
      <header>
        <h1 className="text-3xl font-semibold tracking-tight">Training</h1>
        <p className="text-sm text-muted">Study a case first (3D demo, move by move), then it is quizzed with spaced repetition. Recognition, recall and execution are scheduled separately.</p>
      </header>

      <MethodBanner track={track} />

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
        <div className="rounded-2xl border border-dashed border-line p-6 text-sm text-muted" data-testid="nothing-to-quiz">
          Nothing to quiz yet. Press <b className="text-ink">Study</b> on a set below: go through each case on the 3D cube, move by move, and mark it studied when it makes sense. Only studied cases are quizzed.
          {track === "beginner" ? <> For your method, <b className="text-ink">{sets[0]?.label}</b> comes first.</> : <> <b className="text-ink">2-Look OLL</b> and <b className="text-ink">2-Look PLL</b> come first.</>}
        </div>
      )}

      {sets.map((set) => {
        const inSet = set.cases.filter((c) => learning.includes(c.id)).length;
        const studiedInSet = set.cases.filter((c) => studied.has(c.id)).length;
        return (
          <section key={set.id} className="rounded-2xl border border-line bg-card p-5" data-testid={`set-${set.id}`}>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-semibold">{set.label}</h2>
                <p className="text-xs text-muted">{SET_BLURB[set.id]}</p>
                <p className="text-xs text-muted">{studiedInSet}/{set.cases.length} studied · {inSet} in quizzes</p>
              </div>
              <div className="flex gap-2">
                <Button variant="primary" onClick={() => setStudy({ setId: set.id, caseId: firstToStudy(set.id) })}>{studiedInSet === 0 ? "Study" : studiedInSet < set.cases.length ? "Continue studying" : "Study again"}</Button>
                {inSet > 0 && <Button onClick={() => setLearning(set.cases.map((c) => c.id), false)}>Stop quizzing set</Button>}
                {!CORE_SETS[track].includes(set.id) && <Button onClick={() => void setSetOptIn(set.id, false)}>Remove set</Button>}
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
                    <td>{learning.includes(c.id) || statusOf(c.id) !== "unlearned" ? <StatusPill s={statusOf(c.id)} /> : <span className="text-xs uppercase tracking-wider text-muted">not studied</span>}</td>
                    {SKILLS.map((s) => {
                      const card = cardAt.get(`${c.id}|${s}`);
                      return <td key={s} className="hidden text-right text-muted sm:table-cell">{card && card.reps > 0 ? `${Math.round(retrievability(card) * 100)}%` : "—"}</td>;
                    })}
                    <td className="text-right">
                      <button className="text-xs text-lime hover:underline" onClick={() => setStudy({ setId: set.id, caseId: c.id })}>study</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table></div>
          </section>
        );
      })}

      {profile && optional.length > 0 && (
        <section className="rounded-2xl border border-dashed border-line p-5" data-testid="more-sets">
          <h2 className="font-semibold">More sets</h2>
          <p className="mb-3 text-xs text-muted">{track === "beginner" ? "Not part of the beginner's method, so they are never quizzed unless you add them." : "Not part of your plan right now. Add one to study and quiz it."}</p>
          <div className="flex flex-col gap-2">
            {optional.map((s) => (
              <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line p-3">
                <div className="min-w-0">
                  <div className="text-sm">{s.label} <span className="text-xs text-muted">({s.cases.length})</span></div>
                  <div className="text-xs text-muted">{SET_BLURB[s.id]}</div>
                </div>
                <Button onClick={() => void setSetOptIn(s.id, true)} data-testid={`add-${s.id}`}>Add to my training</Button>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function MethodBanner({ track }: { track: Track }) {
  if (track === "unknown")
    return (
      <div className="rounded-xl border border-line bg-card p-4 text-sm text-muted">
        Tell us how you solve and training will stick to your method. <Link href="/onboarding" className="text-lime underline">Set up your training</Link>
      </div>
    );
  return (
    <div className="rounded-xl border border-line bg-card p-4 text-sm text-muted" data-testid="method-banner">
      <span className="text-ink">Your method: {track === "beginner" ? "Beginner's method (layer by layer)" : "CFOP"}.</span>{" "}
      {track === "beginner"
        ? "Training follows your steps: cross, bottom corners, middle-layer edges, then the 2-look last layer. CFOP F2L stays out unless you add it under More sets."
        : "Training covers F2L and the last layer."}{" "}
      <Link href="/onboarding" className="underline">Change</Link>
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
