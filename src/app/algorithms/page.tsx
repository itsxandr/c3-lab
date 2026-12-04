import Link from "next/link";
import { PLL, TWO_LOOK_OLL, TWO_LOOK_PLL, type AlgorithmCase } from "@/data/algorithms";

function Section({ title, cases }: { title: string; cases: AlgorithmCase[] }) {
  return (
    <section className="mb-10">
      <h2 className="mb-3 text-xs font-medium uppercase tracking-widest text-muted">{title} · {cases.length}</h2>
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-3">
        {cases.map((c) => (
          <Link key={c.id} href={`/cube-lab?case=${c.id}`} className="rounded-xl border border-line bg-card p-4 hover:border-lime-dim">
            <div className="flex items-center justify-between">
              <span className="font-medium">{c.name}</span>
              <span className="text-[10px] uppercase tracking-wider text-lime-dim">{c.verification}</span>
            </div>
            {c.group && <div className="text-xs text-muted">{c.group}</div>}
            <div className="mt-2 font-mono text-xs text-silver">{c.algs[0]}</div>
          </Link>
        ))}
      </div>
    </section>
  );
}

export default function AlgorithmsPage() {
  return (
    <div className="mx-auto max-w-6xl">
      <h1 className="mb-6 text-3xl font-semibold tracking-tight">Algorithms</h1>
      <Section title="2-Look OLL" cases={TWO_LOOK_OLL} />
      <Section title="2-Look PLL" cases={TWO_LOOK_PLL} />
      <Section title="Full PLL" cases={PLL} />
      <p className="text-sm text-muted">Full OLL (57) and F2L (41) arrive in Milestone 6. Every entry must pass the cube-state tests before it ships.</p>
    </div>
  );
}
