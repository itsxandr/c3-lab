"use client";
import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import { Card, Stat } from "@/components/ui/card";
import { averageOf, bestSingle, formatMs, formatSolve } from "@/engines/timer-engine";
import { db, sessionSolves } from "@/lib/database";
import { useSettings } from "@/stores/settings";

const GOAL_MS = 20000;
const PLAN = [
  { what: "Cross practice", min: 5, why: "Plan all four cross edges in inspection before turning." },
  { what: "F2L fundamentals", min: 10, why: "Pair and insert corner-edge pairs; no rotations." },
  { what: "2-Look OLL", min: 5, why: "Learn and recognise your next OLL case." },
  { what: "2-Look PLL", min: 5, why: "Recognition and recall drills." },
  { what: "Timed solves", min: 10, why: "Apply it in full solves." },
];

export default function Dashboard() {
  const sessionId = useSettings((s) => s.currentSessionId);
  const solves =
    useLiveQuery(async () => {
      const sid = sessionId && (await db().sessions.get(sessionId)) ? sessionId : (await db().sessions.orderBy("createdAt").first())?.id;
      return sid ? sessionSolves(sid) : [];
    }, [sessionId]) ?? [];
  const pb = bestSingle(solves);
  const ao12 = averageOf(solves, 12);
  const ref = ao12 && Number.isFinite(ao12) ? ao12 : pb;
  const progress = ref ? Math.max(0, Math.min(100, Math.round((60000 - ref) / (60000 - GOAL_MS) * 100))) : 0;

  return (
    <div className="mx-auto max-w-6xl flex flex-col gap-6">
      <header className="flex items-end justify-between">
        <div>
          <div className="text-sm text-muted">Rank 1 · CFOP Foundations</div>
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
        <Card title="Today's training · 35 min" className="col-span-2">
          <ul className="divide-y divide-line">
            {PLAN.map((p) => (
              <li key={p.what} className="flex items-center justify-between py-3">
                <div>
                  <div className="font-medium">{p.what}</div>
                  <div className="text-sm text-muted">{p.why}</div>
                </div>
                <span className="tabular text-silver">{p.min} min</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-muted">Static starter plan. The adaptive plan generator is specified in docs/specs/todays-training-plan.md.</p>
        </Card>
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
