"use client";
import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import { CheckCircle2, Crosshair, Layers } from "lucide-react";
import { LESSONS, TRACKS } from "@/data/lessons";
import { db } from "@/lib/database";

export function LearnHome() {
  const done = new Set((useLiveQuery(() => db().lessonProgress.toArray(), []) ?? []).map((d) => d.lessonId));
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-8">
      <header>
        <h1 className="text-3xl font-semibold tracking-tight">Learn</h1>
        <p className="text-sm text-muted">CFOP foundations, in the order that helps a 40–60 s solver most.</p>
      </header>
      <div className="grid gap-4 md:grid-cols-2">
        <Link href="/learn/cross-lab" className="rounded-2xl border border-lime-dim bg-card p-5 hover:border-lime">
          <Crosshair className="mb-2 text-lime" size={20} />
          <div className="font-semibold">Cross Lab</div>
          <p className="text-sm text-muted">Inspection trainer with an optimal cross solver, colour comparison, and an edge-by-edge insert drill.</p>
        </Link>
        <Link href="/learn/inserts" className="rounded-2xl border border-line bg-card p-5 hover:border-lime-dim">
          <Layers className="mb-2 text-lime" size={20} />
          <div className="font-semibold">Three-move insert catalogue</div>
          <p className="text-sm text-muted">Every way a cross edge can sit, with the optimal inserts that keep your other edges solved. Found by search, verified by tests.</p>
        </Link>
      </div>
      {TRACKS.map((t) => (
        <section key={t.id}>
          <h2 className="text-lg font-semibold">{t.title}</h2>
          <p className="mb-3 text-sm text-muted">{t.desc}</p>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {LESSONS.filter((l) => l.track === t.id).map((l) => (
              <Link key={l.id} href={`/learn/${l.id}`} className="rounded-xl border border-line bg-card p-4 hover:border-lime-dim">
                <div className="flex items-center justify-between">
                  <span className="font-medium">{l.title}</span>
                  {done.has(l.id) && <CheckCircle2 size={16} className="text-lime" />}
                </div>
                <p className="mt-1 text-sm text-muted">{l.summary}</p>
                <p className="mt-2 text-xs text-muted">{l.minutes} min</p>
              </Link>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
