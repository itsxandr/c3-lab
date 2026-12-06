"use client";
import { memo, useMemo, useState } from "react";
import { formatSolve, rollingAverage, formatMs } from "@/engines/timer-engine";
import { caseName } from "@/engines/scramble-engine";
import type { SolveRow } from "@/lib/database";
import { SolveModal } from "./solve-modal";

/** Memoised: the timer view re-renders every frame while a solve runs, the list only changes with the solves. */
export const SolveList = memo(function SolveList({ solves, precision }: { solves: SolveRow[]; precision: 2 | 3 }) {
  const [open, setOpen] = useState<string | null>(null);
  const { ao5, ao12, rows } = useMemo(
    () => ({ ao5: rollingAverage(solves, 5), ao12: rollingAverage(solves, 12), rows: solves.map((s, i) => ({ s, i })).reverse() }),
    [solves],
  );
  return (
    <div className="max-h-[60vh] overflow-y-auto rounded-2xl border border-line bg-card">
      <table className="tabular w-full text-sm">
        <thead className="sticky top-0 bg-card text-xs text-muted">
          <tr>
            <th className="px-3 py-2 text-left font-normal">#</th>
            <th className="text-right font-normal">time</th>
            <th className="text-right font-normal">ao5</th>
            <th className="px-3 text-right font-normal">ao12</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ s, i }) => (
            <tr key={s.id} data-testid="solve-row" onClick={() => setOpen(s.id)} className="cursor-pointer border-t border-line hover:bg-card-2" title={caseName(s.caseId)}>
              <td className="px-3 py-1.5 text-muted">{i + 1}</td>
              <td className="text-right font-medium">{formatSolve(s, precision)}</td>
              <td className="text-right text-muted">{formatMs(ao5[i], precision)}</td>
              <td className="px-3 text-right text-muted">{formatMs(ao12[i], precision)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {solves.length === 0 && <p className="p-4 text-sm text-muted">No solves in this session yet.</p>}
      <SolveModal solve={solves.find((s) => s.id === open) ?? null} index={solves.findIndex((s) => s.id === open)} onClose={() => setOpen(null)} precision={precision} />
    </div>
  );
});
