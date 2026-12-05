"use client";
import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import { Card, Stat } from "@/components/ui/card";
import { averageOf, bestSingle, formatMs, formatSolve } from "@/engines/timer-engine";
import { db, sessionSolves } from "@/lib/database";
import { useSettings } from "@/stores/settings";
import { PlanCard } from "@/components/coach/plan-card";
import { useCoach } from "@/hooks/use-coach";

const GOAL_MS = 20000;
export default function Dashboard() {
  const sessionId = useSettings((s) => s.currentSessionId);
  const solves =
    useLiveQuery(async () => {
      const sid = sessionId && (await db().sessions.get(sessionId)) ? sessionId : (await db().sessions.orderBy("createdAt").first())?.id;
      return sid ? sessionSolves(sid) : [];
    }, [sessionId]) ?? [];
  const coach = useCoach();
  const pb = bestSingle(solves);
  const ao12 = averageOf(solves, 12);
  const ref = ao12 && Number.isFinite(ao12) ? ao12 : pb;
  const progress = ref ? Math.max(0, Math.min(100, Math.round((60000 - ref) / (60000 - GOAL_MS) * 100))) : 0;

  return (
    <div className="mx-auto max-w-6xl flex flex-col gap-6">
      <header className="flex items-end justify-between">
        <div>
          <div className="text-sm text-muted">{coach ? `Rank ${coach.rank.rank} · ${coach.rank.name} · Level ${coach.level.level} · ${coach.streak.current}-day streak` : "Rank 1 · CFOP Foundations"}</div>
          <h1 className="text-3xl font-semibold tracking-tight">Road to sub-20</h1>
        </div>
        <Link href="/timer" className="rounded-xl bg-lime px-5 py-2.5 font-medium text-black hover:bg-lime-dim">Start solving</Link>
      </header>

      <div className="grid grid-cols-4 gap-4">
        <Card><Stat label="Single PB" value={formatMs(pb)} /></Card>
        <Card><Stat label="Ao5" value={formatMs(averageOf(solves, 5))} /></Card>
        <Card><Stat label="Ao12" value={formatMs(ao12)} /></Card>
        <Card>
          <Stat label="Sub-20 progress" value={`${progress}%`} hint="From 60 s to 20 s, by Ao12 (or PB)" />
          <div className="mt-3 h-1.5 rounded-full bg-card-2"><div className="h-full rounded-full bg-lime" style={{ width: `${progress}%` }} /></div>
        </Card>
      </div>

      <div className="grid grid-cols-3 gap-4">
        {coach ? <PlanCard coach={coach} /> : <Card title="Today's training" className="col-span-2"><p className="text-sm text-muted">Loading your plan…</p></Card>}
        <Card title="Recent solves">
          {solves.length === 0 && <p className="text-sm text-muted">No solves yet.</p>}
          <ul className="space-y-1">
            {solves.slice(-8).reverse().map((s) => (
              <li key={s.id} className="tabular flex justify-between text-sm">
                <span className="text-muted">{new Date(s.createdAt).toLocaleTimeString()}</span>
                <span>{formatSolve(s)}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}
