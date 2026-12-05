import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { createSession, CubeLabDB, newId } from "@/lib/database";
import { queueAllLocal, syncOnce, wipeLocal, type PullRow, type PushRow, type Remote } from "@/lib/sync/engine";

/** In-memory stand-in for the account's user_data table (last write wins, server clock). */
function fakeRemote() {
  const rows = new Map<string, PullRow>();
  let clock = 0;
  const remote: Remote = {
    async push(batch: PushRow[]) {
      for (const r of batch) rows.set(`${r.kind}:${r.id}`, { ...r, data: structuredClone(r.data), updated_at: String(++clock).padStart(10, "0") });
    },
    async pull(since, limit) {
      return [...rows.values()].filter((r) => !since || r.updated_at > since).sort((a, b) => (a.updated_at < b.updated_at ? -1 : 1)).slice(0, limit);
    },
  };
  return { remote, rows };
}
const cursor = () => {
  let v: string | null = null;
  return { get: () => v, set: (x: string) => (v = x) };
};
const fresh = () => new CubeLabDB("sync-" + newId());
const solve = (sessionId: string, t = 12345) => ({ id: newId(), sessionId, timeMs: t, penalty: "none" as const, scramble: "R U", scrambleSource: "cubing.js" as const, inputDevice: "keyboard" as const, createdAt: Date.now(), updatedAt: Date.now() });

describe("account sync", () => {
  it("queues local changes and uploads them", async () => {
    const d = fresh();
    const s = await createSession("A", d);
    await d.solves.add(solve(s.id));
    expect(await d.syncQueue.count()).toBe(2);
    const { remote, rows } = fakeRemote();
    const r = await syncOnce(d, remote, cursor());
    expect(r.pushed).toBe(2);
    expect(rows.size).toBe(2);
    expect(await d.syncQueue.count()).toBe(0);
  });

  it("a second device receives the data, edits and deletes", async () => {
    const a = fresh();
    const b = fresh();
    const { remote } = fakeRemote();
    const ca = cursor();
    const cb = cursor();
    const s = await createSession("Main", a);
    const sv = solve(s.id, 9000);
    await a.solves.add(sv);
    await syncOnce(a, remote, ca);
    await syncOnce(b, remote, cb);
    expect(await b.solves.count()).toBe(1);
    expect((await b.sessions.get(s.id))?.name).toBe("Main");
    expect(await b.syncQueue.count()).toBe(0); // pulled rows are not uploaded again

    await a.solves.update(sv.id, { timeMs: 8000, updatedAt: Date.now() });
    await syncOnce(a, remote, ca);
    await syncOnce(b, remote, cb);
    expect((await b.solves.get(sv.id))?.timeMs).toBe(8000);

    await a.solves.delete(sv.id);
    await syncOnce(a, remote, ca);
    await syncOnce(b, remote, cb);
    expect(await b.solves.count()).toBe(0);
  });

  it("moves existing anonymous data into the account on first sign-in", async () => {
    const d = fresh();
    const s = await createSession("Old", d);
    await d.solves.bulkAdd([solve(s.id), solve(s.id)]);
    await d.syncQueue.clear(); // as if made before sync existed
    await queueAllLocal(d);
    const { remote, rows } = fakeRemote();
    await syncOnce(d, remote, cursor());
    expect(rows.size).toBe(3);
  });

  it("keeps an unsynced local edit over an older remote copy", async () => {
    const a = fresh();
    const b = fresh();
    const { remote } = fakeRemote();
    const ca = cursor();
    const cb = cursor();
    const s = await createSession("X", a);
    await syncOnce(a, remote, ca);
    await syncOnce(b, remote, cb);
    await a.sessions.update(s.id, { name: "From A", updatedAt: Date.now() });
    await syncOnce(a, remote, ca);
    await b.sessions.update(s.id, { name: "From B", updatedAt: Date.now() }); // pending on B
    await syncOnce(b, remote, cb);
    expect((await b.sessions.get(s.id))?.name).toBe("From B");
    await syncOnce(a, remote, ca);
    expect((await a.sessions.get(s.id))?.name).toBe("From B");
  });

  it("wipes local data when a different account takes over", async () => {
    const d = fresh();
    const s = await createSession("Mine", d);
    await d.solves.add(solve(s.id));
    await wipeLocal(d);
    expect(await d.solves.count()).toBe(0);
    expect(await d.sessions.count()).toBe(0);
    expect(await d.syncQueue.count()).toBe(0);
  });
});
