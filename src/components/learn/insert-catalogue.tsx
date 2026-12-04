"use client";
import Link from "next/link";
import { useState } from "react";
import { Twisty } from "@/components/cube/twisty";
import { CROSS_INSERTS, insertTip, insertTitle } from "@/data/cross-inserts";

export function InsertCatalogue() {
  const [sel, setSel] = useState(CROSS_INSERTS.find((c) => c.moves === 3)!.id);
  const c = CROSS_INSERTS.find((x) => x.id === sel)!;
  const groups = [1, 2, 3, 4].map((n) => ({ n, cases: CROSS_INSERTS.filter((x) => x.moves === n) })).filter((g) => g.cases.length);
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6">
      <Link href="/learn" className="text-sm text-muted hover:text-ink">← Learn</Link>
      <header>
        <h1 className="text-3xl font-semibold tracking-tight">Cross insert catalogue</h1>
        <p className="text-sm text-muted">The front cross edge in every possible spot, with the other three cross edges already solved. Every solution is optimal and keeps the solved edges, proven by exhaustive search and checked by automated tests.</p>
      </header>
      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="flex flex-col gap-5">
          {groups.map((g) => (
            <section key={g.n}>
              <h2 className="mb-2 text-xs uppercase tracking-widest text-muted">{g.n}-move inserts · {g.cases.length}</h2>
              <div className="grid gap-2 md:grid-cols-2">
                {g.cases.map((x) => (
                  <button key={x.id} onClick={() => setSel(x.id)} className={`rounded-xl border p-3 text-left text-sm ${x.id === sel ? "border-lime bg-card-2" : "border-line bg-card hover:border-lime-dim"}`}>
                    <div>{insertTitle(x)}</div>
                    <div className="font-mono text-xs text-silver">{x.solutions.join("  ·  ")}</div>
                  </button>
                ))}
              </div>
            </section>
          ))}
        </div>
        <aside className="sticky top-6 flex h-fit flex-col gap-3">
          <div className="aspect-square rounded-2xl border border-line bg-card">
            <Twisty key={c.id} setup={c.setup} alg={c.solutions[0]} stickering="Cross" tempoScale={0.6} className="h-full w-full" />
          </div>
          <div className="rounded-2xl border border-line bg-card p-4 text-sm">
            <div className="font-medium">{insertTitle(c)}</div>
            <div className="mt-1 font-mono text-lime">{c.solutions[0]}</div>
            {c.solutions.length > 1 && <div className="mt-1 text-xs text-muted">Also optimal: {c.solutions.slice(1).join("  ·  ")}</div>}
            <p className="mt-3 text-muted">{insertTip(c)}</p>
          </div>
        </aside>
      </div>
    </div>
  );
}
