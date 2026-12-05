"use client";
import { useEffect, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Twisty } from "@/components/cube/twisty";
import { Button, Modal } from "@/components/ui/modal";
import { formatMs, formatSolve, type Penalty } from "@/engines/timer-engine";
import { caseName } from "@/engines/scramble-engine";
import { db, moveSolves, type SolveRow } from "@/lib/database";
import { setPenalty } from "@/hooks/use-timer";
import { useUI } from "@/stores/ui";

export function SolveModal({ solve, index, onClose, precision }: { solve: SolveRow | null; index: number; onClose: () => void; precision: 2 | 3 }) {
  const sessions = useLiveQuery(() => db().sessions.toArray(), []) ?? [];
  const [comment, setComment] = useState("");
  const { showToast } = useUI();
  useEffect(() => {
    // sync editor with the opened solve
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setComment(solve?.comment ?? "");
  }, [solve?.id, solve?.comment]);
  if (!solve) return null;
  const pen = (p: Penalty) => setPenalty(solve.id, p);
  return (
    <Modal open onClose={onClose} title={`Solve #${index + 1} · ${formatSolve(solve, precision)}`}>
      <div className="grid gap-5 sm:grid-cols-[1fr_220px]">
        <div className="space-y-3 text-sm">
          <div className="text-muted">{new Date(solve.createdAt).toLocaleString()} · {solve.inputDevice} · {solve.scrambleSource === "case-setup" ? `training: ${caseName(solve.caseId) ?? "case"}` : solve.scrambleSource}</div>
          <p className="font-mono text-silver">{solve.scramble}</p>
          {solve.splits && (
            <div className="tabular grid grid-cols-4 gap-2 rounded-lg border border-line p-2 text-center">
              {(["cross", "f2l", "oll", "pll"] as const).map((k) => (
                <div key={k}>
                  <div className="text-xs uppercase text-muted">{k}</div>
                  <div>{formatMs(solve.splits?.[k] ?? null, precision)}</div>
                </div>
              ))}
            </div>
          )}
          <div className="flex gap-2">
            {(["none", "+2", "DNF"] as const).map((p) => (
              <Button key={p} variant={solve.penalty === p ? "primary" : "ghost"} onClick={() => pen(p)}>{p === "none" ? "OK" : p}</Button>
            ))}
            <Button onClick={() => navigator.clipboard?.writeText(`${formatSolve(solve, precision)}   ${solve.scramble}`)}>Copy</Button>
          </div>
          <textarea
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            onBlur={() => db().solves.update(solve.id, { comment: comment || undefined, updatedAt: Date.now() })}
            placeholder="Comment (saved when you click away)"
            className="h-20 w-full rounded-lg border border-line bg-card-2 p-2"
          />
          <div className="flex items-center gap-2">
            <select
              aria-label="Move to session"
              defaultValue=""
              onChange={async (e) => {
                if (!e.target.value) return;
                await moveSolves([solve.id], e.target.value);
                showToast({ text: "Solve moved" });
                onClose();
              }}
              className="rounded-lg border border-line bg-card-2 px-2 py-1.5"
            >
              <option value="">Move to session…</option>
              {sessions.filter((s) => s.id !== solve.sessionId).map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
            <Button
              variant="danger"
              className="ml-auto"
              onClick={async () => {
                await db().solves.delete(solve.id);
                showToast({ text: "Solve deleted", action: { label: "Undo", run: () => db().solves.add(solve) } });
                onClose();
              }}
            >
              Delete
            </Button>
          </div>
        </div>
        <div className="aspect-square rounded-xl border border-line">
          <Twisty alg="" setup={solve.scramble} orient="after" controls={false} className="h-full w-full" />
        </div>
      </div>
    </Modal>
  );
}
