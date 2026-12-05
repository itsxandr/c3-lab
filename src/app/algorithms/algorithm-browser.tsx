"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { ALL_SETS } from "@/data/algorithms";
import { db } from "@/lib/database";
import { CaseThumb } from "@/components/training/case-thumb";

export function AlgorithmBrowser() {
  const [setId, setSetId] = useState(ALL_SETS[0].id);
  const [q, setQ] = useState("");
  const set = ALL_SETS.find((s) => s.id === setId) ?? ALL_SETS[0];
  const rows = useLiveQuery(() => db().userAlgorithms.toArray(), []);
  const byId = useMemo(() => new Map((rows ?? []).map((r) => [r.caseId, r])), [rows]);
  const cases = set.cases.filter((c) => !q || `${c.name} ${c.group ?? ""} ${c.algs.join(" ")}`.toLowerCase().includes(q.toLowerCase()));
  const groups = [...new Set(cases.map((c) => c.group ?? ""))];

  return (
    <>
      <div className="mb-5 flex flex-wrap items-center gap-2">
        {ALL_SETS.map((s) => (
          <button key={s.id} onClick={() => setSetId(s.id)} data-testid={`set-${s.id}`} className={`rounded-full border px-3 py-1 text-sm ${s.id === setId ? "border-lime text-lime" : "border-line text-silver"}`}>
            {s.label} · {s.cases.length}
          </button>
        ))}
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or moves…" className="w-full rounded-lg border sm:ml-auto sm:w-auto border-line bg-card-2 px-3 py-1.5 text-sm" aria-label="Search algorithms" />
      </div>
      {groups.map((g) => (
        <section key={g} className="mb-8">
          {g && <h2 className="mb-3 text-xs font-medium uppercase tracking-widest text-muted">{g}</h2>}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {cases.filter((c) => (c.group ?? "") === g).map((c) => {
              const u = byId.get(c.id);
              const alg = u?.preferredAlg ?? c.algs[0];
              return (
                <Link key={c.id} href={`/cube-lab?case=${c.id}`} data-testid="alg-card" className="rounded-xl border border-line bg-card p-4 hover:border-lime-dim">
                  <div className="flex items-center justify-between">
                    <span className="font-medium">{c.name}</span>
                    <span className="text-[10px] uppercase tracking-wider text-lime-dim">{u && u.status !== "unlearned" ? u.status : c.verification}</span>
                  </div>
                  <div className="mt-2 flex items-center gap-3">
                    <CaseThumb c={c} className="w-20 shrink-0" />
                    <div className="font-mono text-xs text-silver">{alg}</div>
                  </div>
                  {u?.notes && <div className="mt-1 truncate text-xs text-muted">{u.notes}</div>}
                </Link>
              );
            })}
          </div>
        </section>
      ))}
      {cases.length === 0 && <p className="text-sm text-muted">No algorithms match.</p>}
    </>
  );
}
