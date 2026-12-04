export function Card({ title, children, className = "" }: { title?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl border border-line bg-card p-5 ${className}`}>
      {title && <h2 className="mb-3 text-xs font-medium uppercase tracking-widest text-muted">{title}</h2>}
      {children}
    </section>
  );
}

export function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div>
      <div className="text-xs text-muted">{label}</div>
      <div className="tabular text-3xl font-semibold">{value}</div>
      {hint && <div className="text-xs text-muted mt-1">{hint}</div>}
    </div>
  );
}

export function Planned({ milestone, children }: { milestone: number; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-line p-8 text-muted">
      <div className="text-xs uppercase tracking-widest text-lime-dim mb-2">Planned · Milestone {milestone}</div>
      {children}
    </div>
  );
}
