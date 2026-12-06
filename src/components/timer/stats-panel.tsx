"use client";
import { memo } from "react";
import { formatMs, type SessionStats } from "@/engines/timer-engine";

const ROWS = ["mo3", "ao5", "ao12", "ao50", "ao100", "ao1000"] as const;

export const StatsPanel = memo(function StatsPanel({ stats, precision }: { stats: SessionStats; precision: 2 | 3 }) {
  return (
    <div className="rounded-2xl border border-line bg-card p-4 text-sm">
      <div className="mb-3 grid grid-cols-2 gap-3">
        <Big label="Best single" v={formatMs(stats.best, precision)} accent />
        <Big label="Mean" v={formatMs(stats.mean, precision)} />
      </div>
      <table className="tabular w-full">
        <thead>
          <tr className="text-xs text-muted">
            <th className="text-left font-normal" />
            <th className="text-right font-normal">current</th>
            <th className="text-right font-normal">best</th>
          </tr>
        </thead>
        <tbody>
          {ROWS.map((r) => (
            <tr key={r}>
              <td className="py-0.5 text-muted">{r}</td>
              <td className="text-right">{formatMs(stats.current[r], precision)}</td>
              <td className="text-right text-lime">{formatMs(stats.best_[r], precision)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="mt-3 grid grid-cols-3 gap-2 text-xs text-muted">
        <span>Solves <b className="text-ink">{stats.solved}/{stats.count}</b></span>
        <span>SD <b className="text-ink">{formatMs(stats.sd, precision)}</b></span>
        <span>DNF <b className="text-ink">{Math.round(stats.dnfRate * 100)}%</b></span>
      </div>
    </div>
  );
});

function Big({ label, v, accent }: { label: string; v: string; accent?: boolean }) {
  return (
    <div>
      <div className="text-xs text-muted">{label}</div>
      <div className={`text-2xl font-semibold ${accent ? "text-lime" : ""}`}>{v}</div>
    </div>
  );
}
