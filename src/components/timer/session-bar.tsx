"use client";
import { useRef, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Download, Pencil, Plus, Trash2, Upload } from "lucide-react";
import { Button, Modal } from "@/components/ui/modal";
import { parseImport, solvesToCsv, toC3Json, type ImportResult } from "@/engines/timer-engine";
import { TRAINING_MODES, type TrainingMode } from "@/engines/scramble-engine";
import { createSession, db, deleteSession, exportSessions, importSessions, renameSession } from "@/lib/database";
import { useSettings } from "@/stores/settings";
import { useUI } from "@/stores/ui";

function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  a.click();
  URL.revokeObjectURL(url);
}

export function SessionBar({ sessionId }: { sessionId: string | null }) {
  const sessions = useLiveQuery(() => db().sessions.orderBy("createdAt").toArray(), []) ?? [];
  const { set, trainingMode } = useSettings();
  const { showToast } = useUI();
  const [dialog, setDialog] = useState<null | "new" | "rename" | "delete" | "export" | "import">(null);
  const [name, setName] = useState("");
  const [pending, setPending] = useState<ImportResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const current = sessions.find((s) => s.id === sessionId);

  const close = () => {
    setDialog(null);
    setError(null);
    setPending(null);
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <select
        aria-label="Session"
        value={sessionId ?? ""}
        onChange={(e) => set({ currentSessionId: e.target.value })}
        className="rounded-lg border border-line bg-card-2 px-2 py-1.5 text-sm"
      >
        {sessions.map((s) => (
          <option key={s.id} value={s.id}>{s.name}</option>
        ))}
      </select>
      <Button title="New session" onClick={() => { setName(""); setDialog("new"); }}><Plus size={14} /></Button>
      <Button title="Rename session" onClick={() => { setName(current?.name ?? ""); setDialog("rename"); }}><Pencil size={14} /></Button>
      <Button title="Delete session" onClick={() => setDialog("delete")} disabled={sessions.length <= 1}><Trash2 size={14} /></Button>
      <span className="mx-2 h-5 w-px bg-line" />
      <select
        aria-label="Scramble mode"
        value={trainingMode}
        onChange={(e) => set({ trainingMode: e.target.value as TrainingMode })}
        className="rounded-lg border border-line bg-card-2 px-2 py-1.5 text-sm"
      >
        {TRAINING_MODES.map((m) => (
          <option key={m.id} value={m.id}>{m.label}</option>
        ))}
      </select>
      <div className="ml-auto flex gap-2">
        <Button onClick={() => setDialog("import")}><Upload size={14} className="inline mr-1" />Import</Button>
        <Button onClick={() => setDialog("export")}><Download size={14} className="inline mr-1" />Export</Button>
      </div>

      <Modal open={dialog === "new" || dialog === "rename"} onClose={close} title={dialog === "new" ? "New session" : "Rename session"}>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (dialog === "new") set({ currentSessionId: (await createSession(name)).id });
            else if (sessionId) await renameSession(sessionId, name);
            close();
          }}
          className="flex gap-2"
        >
          <input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Session name" className="flex-1 rounded-lg border border-line bg-card-2 px-3 py-2" />
          <Button variant="primary" type="submit">Save</Button>
        </form>
      </Modal>

      <Modal open={dialog === "delete"} onClose={close} title="Delete session?">
        <p className="mb-4 text-sm text-muted">This permanently deletes “{current?.name}” and all of its solves. Export first if you want a backup.</p>
        {error && <p className="mb-3 text-sm text-danger">{error}</p>}
        <div className="flex justify-end gap-2">
          <Button onClick={close}>Cancel</Button>
          <Button
            variant="danger"
            onClick={async () => {
              if (!sessionId) return;
              try {
                await deleteSession(sessionId);
                set({ currentSessionId: (await db().sessions.orderBy("createdAt").first())?.id ?? null });
                close();
              } catch (e) {
                setError(String((e as Error).message));
              }
            }}
          >
            Delete
          </Button>
        </div>
      </Modal>

      <Modal open={dialog === "export"} onClose={close} title="Export solves">
        <div className="flex flex-wrap gap-2">
          <Button onClick={async () => download(`c3-lab-${current?.name ?? "session"}.csv`, solvesToCsv(current?.name ?? "", (await exportSessions(sessionId ? [sessionId] : []))[0]?.solves ?? []), "text/csv")}>This session · CSV</Button>
          <Button onClick={async () => download(`c3-lab-${current?.name ?? "session"}.json`, toC3Json(await exportSessions(sessionId ? [sessionId] : [])), "application/json")}>This session · JSON</Button>
          <Button variant="primary" onClick={async () => download(`c3-lab-backup-${new Date().toISOString().slice(0, 10)}.json`, toC3Json(await exportSessions()), "application/json")}>All sessions · JSON backup</Button>
        </div>
      </Modal>

      <Modal open={dialog === "import"} onClose={close} title="Import solves">
        <p className="mb-3 text-sm text-muted">Accepts a c³ Lab JSON export or a csTimer export file. Imported sessions are added as new sessions; nothing is overwritten.</p>
        <input
          ref={file}
          type="file"
          accept=".json,.txt,application/json,text/plain"
          onChange={async (e) => {
            setError(null);
            setPending(null);
            const f = e.target.files?.[0];
            if (!f) return;
            try {
              setPending(parseImport(await f.text()));
            } catch (err) {
              setError((err as Error).message);
            }
          }}
          className="text-sm"
        />
        {error && <p className="mt-3 text-sm text-danger">{error}</p>}
        {pending && (
          <div className="mt-4 rounded-lg border border-line p-3 text-sm">
            <div className="mb-2 text-muted">Detected {pending.format === "cstimer" ? "csTimer" : "c³ Lab"} file:</div>
            <ul className="mb-3 space-y-1">
              {pending.sessions.map((s, i) => (
                <li key={i}>{s.name} · {s.solves.length} solves</li>
              ))}
            </ul>
            <Button
              variant="primary"
              onClick={async () => {
                const n = await importSessions(pending.sessions);
                showToast({ text: `Imported ${n} solves into ${pending.sessions.length} new session(s)` });
                close();
              }}
            >
              Import {pending.sessions.reduce((a, s) => a + s.solves.length, 0)} solves
            </Button>
          </div>
        )}
      </Modal>
    </div>
  );
}
