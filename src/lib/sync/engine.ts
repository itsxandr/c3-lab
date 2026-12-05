/**
 * Offline-first sync. Local Dexie stays the working copy; every change is queued by a table hook
 * and uploaded to the signed-in account, then changes from other devices are pulled and applied.
 * Last write wins per row. Deletes travel as tombstones. The remote is injected so this is testable.
 */
import type { CubeLabDB } from "@/lib/database";
import { SYNCED_TABLES } from "./tables";

export interface PushRow { kind: string; id: string; data: unknown; deleted: boolean }
export interface PullRow extends PushRow { updated_at: string }
export interface Remote {
  push(rows: PushRow[]): Promise<void>;
  pull(since: string | null, limit: number): Promise<PullRow[]>;
}
export interface Cursor { get(): string | null; set(v: string): void }

const PUSH_CHUNK = 400;
const PULL_PAGE = 1000;

/** Queue every local row, used the first time a browser's anonymous data meets an account. */
export async function queueAllLocal(d: CubeLabDB) {
  for (const [name, pk] of Object.entries(SYNCED_TABLES)) {
    const rows = (await d.table(name).toArray()) as Record<string, unknown>[];
    await d.syncQueue.bulkPut(rows.map((r) => ({ key: `${name}:${String(r[pk])}`, table: name, pk: String(r[pk]), op: "put" as const, at: Date.now() })));
  }
}

/** Remove all account-bound data from this device (when a different account signs in). */
export async function wipeLocal(d: CubeLabDB) {
  d.applyingRemote = true;
  try {
    for (const name of Object.keys(SYNCED_TABLES)) await d.table(name).clear();
    await d.syncQueue.clear();
  } finally {
    d.applyingRemote = false;
  }
}

export async function pushPending(d: CubeLabDB, remote: Remote): Promise<number> {
  const queue = await d.syncQueue.toArray();
  let sent = 0;
  for (let i = 0; i < queue.length; i += PUSH_CHUNK) {
    const chunk = queue.slice(i, i + PUSH_CHUNK);
    const rows: PushRow[] = [];
    for (const q of chunk) {
      if (q.op === "delete") {
        rows.push({ kind: q.table, id: q.pk, data: null, deleted: true });
        continue;
      }
      const row = await d.table(q.table).get(q.pk);
      if (row) rows.push({ kind: q.table, id: q.pk, data: row, deleted: false });
    }
    if (rows.length) await remote.push(rows);
    // drop only entries not touched again while we were uploading
    const fresh = await d.syncQueue.bulkGet(chunk.map((q) => q.key));
    const done = chunk.filter((q, j) => fresh[j]?.at === q.at).map((q) => q.key);
    await d.syncQueue.bulkDelete(done);
    sent += rows.length;
  }
  return sent;
}

export async function pullChanges(d: CubeLabDB, remote: Remote, cursor: Cursor): Promise<number> {
  let applied = 0;
  for (;;) {
    const rows = await remote.pull(cursor.get(), PULL_PAGE);
    if (rows.length === 0) break;
    const pending = new Set((await d.syncQueue.toArray()).map((q) => q.key));
    d.applyingRemote = true;
    try {
      for (const name of Object.keys(SYNCED_TABLES)) {
        const mine = rows.filter((r) => r.kind === name && !pending.has(`${name}:${r.id}`)); // local unsynced edits win
        const puts = mine.filter((r) => !r.deleted).map((r) => r.data);
        const dels = mine.filter((r) => r.deleted).map((r) => r.id);
        if (puts.length) await d.table(name).bulkPut(puts);
        if (dels.length) await d.table(name).bulkDelete(dels);
        applied += mine.length;
      }
    } finally {
      d.applyingRemote = false;
    }
    cursor.set(rows[rows.length - 1].updated_at);
    if (rows.length < PULL_PAGE) break;
  }
  return applied;
}

/**
 * Each device creates its own default "Main 3x3" session before it ever sees the account, so after
 * syncing there can be several sessions with the same name. Fold them into the oldest one: its solves
 * move over and the duplicates are deleted everywhere. Deterministic, so two devices agree.
 * Returns a map of removed session id -> kept id.
 */
export async function mergeDuplicateSessions(d: CubeLabDB): Promise<Map<string, string>> {
  const sessions = await d.sessions.toArray();
  const groups = new Map<string, typeof sessions>();
  for (const s of sessions) {
    const k = s.name.trim().toLowerCase();
    groups.set(k, [...(groups.get(k) ?? []), s]);
  }
  const moved = new Map<string, string>();
  for (const g of groups.values()) {
    if (g.length < 2) continue;
    g.sort((a, b) => a.createdAt - b.createdAt || (a.id < b.id ? -1 : 1));
    const keep = g[0];
    for (const dup of g.slice(1)) {
      await d.transaction("rw", d.sessions, d.solves, async () => {
        const now = Date.now();
        const solves = await d.solves.where("sessionId").equals(dup.id).toArray();
        await d.solves.bulkPut(solves.map((s) => ({ ...s, sessionId: keep.id, updatedAt: now })));
        await d.sessions.delete(dup.id);
      });
      moved.set(dup.id, keep.id);
    }
  }
  return moved;
}

/** One full round: upload local changes, download everyone else's, tidy duplicates, upload the tidy-up. */
export async function syncOnce(d: CubeLabDB, remote: Remote, cursor: Cursor) {
  let pushed = await pushPending(d, remote);
  const pulled = await pullChanges(d, remote, cursor);
  const merged = await mergeDuplicateSessions(d);
  if (merged.size) {
    await new Promise((r) => setTimeout(r, 0)); // let the change hooks queue the merge
    await waitForQueue(d);
    pushed += await pushPending(d, remote);
  }
  return { pushed, pulled, merged };
}

/** markDirty writes the queue outside the caller's transaction; wait until those writes land. */
async function waitForQueue(d: CubeLabDB) {
  for (let i = 0; i < 20; i++) {
    const before = await d.syncQueue.count();
    await new Promise((r) => setTimeout(r, 10));
    if ((await d.syncQueue.count()) === before) return;
  }
}
