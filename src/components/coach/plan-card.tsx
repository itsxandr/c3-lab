"use client";
import Link from "next/link";
import { useState } from "react";
import { Card } from "@/components/ui/card";
import { setPlanMinutes, togglePlanItem } from "@/lib/database";
import { planMinutes } from "@/engines/coach-engine/plan";
import { useCoach } from "@/hooks/use-coach";

type Coach = NonNullable<ReturnType<typeof useCoach>>;

export function PlanCard({ coach }: { coach: Coach }) {
  const [why, setWhy] = useState(false);
  const { plan, completed, minutes, today, rank } = coach;
  const next = plan.find((i) => !completed.has(i.id));
  const done = plan.filter((i) => completed.has(i.id)).length;

  return (
    <Card title={`Today's training · ${planMinutes(plan)} min`} className="col-span-2">
      <div className="mb-3 flex items-center gap-3 text-sm text-muted">
        <label className="flex items-center gap-2">
          Session length
          <select value={minutes} onChange={(e) => void setPlanMinutes(today, +e.target.value)} className="rounded border border-line bg-card-2 px-2 py-1 text-silver" data-testid="plan-minutes">
            {[10, 20, 35, 45, 60, 90].map((m) => <option key={m} value={m}>{m} min</option>)}
          </select>
        </label>
        <span className="ml-auto">{done}/{plan.length} done</span>
      </div>
      <ul className="divide-y divide-line" data-testid="plan-items">
        {plan.map((p) => {
          const isDone = completed.has(p.id);
          return (
            <li key={p.id} className="flex items-center gap-3 py-3" data-testid="plan-item" data-kind={p.kind}>
              <button onClick={() => void togglePlanItem(today, p.id, minutes)} aria-label={isDone ? `Mark ${p.title} not done` : `Mark ${p.title} done`} className={`h-5 w-5 shrink-0 rounded border ${isDone ? "border-lime bg-lime" : "border-line"}`} />
              <Link href={p.link} className="min-w-0 flex-1">
                <div className={`font-medium ${isDone ? "text-muted line-through" : ""}`}>{p.title}</div>
                <div className="text-sm text-muted">{p.reason}</div>
              </Link>
              <span className="tabular text-silver">{p.minutes} min</span>
            </li>
          );
        })}
      </ul>
      <div className="mt-4 flex items-center gap-3">
        {next ? <Link href={next.link} className="rounded-xl bg-lime px-4 py-2 text-sm font-medium text-black hover:bg-lime-dim" data-testid="start-session">Start: {next.title}</Link> : <span className="text-sm text-lime">All done for today. Nice work.</span>}
        <button onClick={() => setWhy((w) => !w)} className="text-xs text-muted underline">Why this plan?</button>
      </div>
      {why && (
        <ul className="mt-3 list-disc space-y-1 pl-5 text-xs text-muted" data-testid="plan-why">
          <li>Rank {rank.rank} ({rank.name}) sets the default balance between cross, F2L and last layer.</li>
          <li>Due reviews always come first (up to 30% of the time); timed solves are always at least 25%.</li>
          <li>{coach.shares ? `Stage shares from ${coach.shares.n} split solves: cross ${(coach.shares.cross * 100).toFixed(0)}%, F2L ${(coach.shares.f2l * 100).toFixed(0)}%, OLL ${(coach.shares.oll * 100).toFixed(0)}%, PLL ${(coach.shares.pll * 100).toFixed(0)}%.` : "No split data yet: record manual splits in the timer to tune F2L vs last layer."}</li>
          <li>{coach.weak.length ? `Weak cases: ${coach.weak.map((w) => w.name).join(", ")}.` : "No weak cases detected yet."}</li>
          <li>At most 2 new algorithms a day, and only when reviews are light and recall accuracy is 80% or better.</li>
          <li>Completing an item earns XP; skipping earns none.</li>
        </ul>
      )}
    </Card>
  );
}
