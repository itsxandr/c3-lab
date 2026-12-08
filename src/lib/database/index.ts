/**
 * Offline-first local database (IndexedDB via Dexie). Supabase sync comes later;
 * every row has `updatedAt` so a sync layer can diff.
 */
import Dexie, { type EntityTable } from "dexie";
import { SYNCED_TABLES } from "@/lib/sync/tables";
import { newCard as _newCard, review as _review } from "@/engines/retention-engine";
import { deriveStatus as _deriveStatus } from "@/engines/training-engine";
import type { Grade } from "ts-fsrs";
import type { Profile } from "@/engines/coach-engine/profile";
import { seedCard as _seedCard } from "@/engines/retention-engine";
import type { Card } from "ts-fsrs";
import type { Penalty, PortableSession } from "@/engines/timer-engine";
import type { ScrambleSource } from "@/engines/scramble-engine";
import type { Skill } from "@/engines/retention-engine";

export interface SessionRow {
  id: string;
  name: string;
  event: "333";
  createdAt: number;
  updatedAt: number;
}

export interface SolveRow {
  id: string;
  sessionId: string;
  timeMs: number;
  penalty: Penalty;
  scramble: string;
  scrambleSource: ScrambleSource;
  scrambleVersion?: string;
  /** training case id for case-setup scrambles */
  caseId?: string;
  /** optional manual splits in ms */
  splits?: { cross?: number; f2l?: number; oll?: number; pll?: number };
  inputDevice: "keyboard" | "touch" | "smart-timer" | "smart-cube";
  comment?: string;
  createdAt: number;
  updatedAt: number;
}

/** Per-user state for a canonical algorithm case (canonical data lives in src/data). */
export interface UserAlgorithmRow {
  caseId: string;
  status: "unlearned" | "learning" | "recognized" | "memorized" | "consistent" | "mastered";
  preferredAlg?: string;
  notes?: string;
  /** when the case was studied (3D demo / step by step). Only studied cases are quizzed. */
  studiedAt?: number;
  updatedAt: number;
}

export interface ReviewCardRow { id: string; caseId: string; skill: Skill; card: Card; updatedAt: number }

export interface ReviewLogRow {
  id: string;
  caseId: string;
  skill: Skill;
  grade: number;
  ms?: number;
  mistakes?: number;
  createdAt: number;
}

export interface CrossAttemptRow {
  id: string;
  mode: "inspection" | "drill";
  color: string;
  scramble: string;
  plan: string;
  solved: boolean;
  length: number;
  optimal: number;
  ms: number;
  createdAt: number;
}

/** One row per local day: which plan items were completed and the chosen time budget. */
export interface DailyPlanRow { date: string; minutes: number; completed: string[]; updatedAt: number }

export interface LessonProgressRow { lessonId: string; completedAt: number }

/** A local change that still has to reach the account (see lib/sync). */
export interface SyncQueueRow { key: string; table: string; pk: string; op: "put" | "delete"; at: number }

/** Synced key/value preferences (e.g. key "settings" = timer and view settings). */
export interface PrefRow { key: string; value: unknown; updatedAt: number }

export class CubeLabDB extends Dexie {
  prefs!: EntityTable<PrefRow, "key">;
  syncQueue!: EntityTable<SyncQueueRow, "key">;
  /** true while remote changes are written locally, so they are not queued for upload again */
  applyingRemote = false;
  crossAttempts!: EntityTable<CrossAttemptRow, "id">;
  lessonProgress!: EntityTable<LessonProgressRow, "lessonId">;
  dailyPlans!: EntityTable<DailyPlanRow, "date">;
  profile!: EntityTable<Profile, "id">;
  sessions!: EntityTable<SessionRow, "id">;
  solves!: EntityTable<SolveRow, "id">;
  userAlgorithms!: EntityTable<UserAlgorithmRow, "caseId">;
  reviewCards!: EntityTable<ReviewCardRow, "id">;
  reviewLogs!: EntityTable<ReviewLogRow, "id">;

  constructor(name = "c3-lab") {
    super(name);
    this.version(1).stores({
      sessions: "id, createdAt",
      solves: "id, sessionId, createdAt, [sessionId+createdAt]",
      userAlgorithms: "caseId, status",
      reviewCards: "id, caseId, skill, card.due",
      reviewLogs: "id, caseId, skill, createdAt",
    });
    this.version(2).stores({
      solves: "id, sessionId, createdAt, [sessionId+createdAt], caseId",
    });
    this.version(3).stores({
      crossAttempts: "id, createdAt, mode",
      lessonProgress: "lessonId",
    });
    this.version(4).stores({
      dailyPlans: "date",
    });
    this.version(5).stores({
      profile: "id",
    });
    this.version(6).stores({
      syncQueue: "key, table",
    });
    this.version(7).stores({
      prefs: "key",
    });
    // Track every change to the synced tables so they can be uploaded to the signed-in account.
    for (const [name, pk] of Object.entries(SYNCED_TABLES)) {
      const table = this.table(name);
      table.hook("creating", (primKey, obj) => {
        this.markDirty(name, primKey ?? (obj as Record<string, unknown>)[pk], "put");
      });
      table.hook("updating", (_mods, primKey) => {
        this.markDirty(name, primKey, "put");
      });
      table.hook("deleting", (primKey) => {
        this.markDirty(name, primKey, "delete");
      });
    }
  }

  markDirty(table: string, pk: unknown, op: "put" | "delete") {
    if (this.applyingRemote || pk == null) return;
    const row: SyncQueueRow = { key: `${table}:${String(pk)}`, table, pk: String(pk), op, at: Date.now() };
    // outside the caller's transaction, so callers that did not list syncQueue still work
    Dexie.ignoreTransaction(() => {
      this.syncQueue.put(row).then(
        () => typeof window !== "undefined" && window.dispatchEvent(new Event("c3-dirty")),
        () => {},
      );
    });
  }
}

let _db: CubeLabDB | null = null;
export function db(): CubeLabDB {
  _db ??= new CubeLabDB();
  return _db;
}

export const newId = () => crypto.randomUUID();

export async function ensureDefaultSession(d = db()): Promise<SessionRow> {
  const first = await d.sessions.orderBy("createdAt").first();
  if (first) return first;
  return createSession("Main 3x3", d);
}

export async function createSession(name: string, d = db()): Promise<SessionRow> {
  const now = Date.now();
  const base = name.trim() || "Session";
  const taken = new Set((await d.sessions.toArray()).map((x) => x.name.trim().toLowerCase()));
  let unique = base;
  for (let i = 2; taken.has(unique.toLowerCase()); i++) unique = `${base} (${i})`;
  const s: SessionRow = { id: newId(), name: unique, event: "333", createdAt: now, updatedAt: now };
  await d.sessions.add(s);
  return s;
}

export async function renameSession(id: string, name: string, d = db()) {
  await d.sessions.update(id, { name: name.trim() || "Session", updatedAt: Date.now() });
}

/** Deletes a session and all its solves. Refuses to delete the last session. */
export async function deleteSession(id: string, d = db()) {
  if ((await d.sessions.count()) <= 1) throw new Error("Can't delete your only session.");
  await d.transaction("rw", d.sessions, d.solves, async () => {
    await d.solves.where("sessionId").equals(id).delete();
    await d.sessions.delete(id);
  });
}

export async function moveSolves(ids: string[], toSessionId: string, d = db()) {
  const now = Date.now();
  await d.solves.bulkUpdate(ids.map((key) => ({ key, changes: { sessionId: toSessionId, updatedAt: now } })));
}

export async function sessionSolves(sessionId: string, d = db()): Promise<SolveRow[]> {
  return d.solves.where("[sessionId+createdAt]").between([sessionId, Dexie.minKey], [sessionId, Dexie.maxKey]).toArray();
}

export async function exportSessions(sessionIds?: string[], d = db()): Promise<PortableSession[]> {
  const sessions = (await d.sessions.orderBy("createdAt").toArray()).filter((s) => !sessionIds || sessionIds.includes(s.id));
  return Promise.all(
    sessions.map(async (s) => ({
      name: s.name,
      createdAt: s.createdAt,
      solves: (await sessionSolves(s.id, d)).map(({ timeMs, penalty, scramble, comment, createdAt, splits, scrambleSource, caseId }) => ({
        timeMs,
        penalty,
        scramble,
        comment,
        createdAt,
        splits,
        scrambleSource,
        caseId,
      })),
    })),
  );
}

/** Imports sessions as new sessions (never overwrites). Returns number of solves imported. */
export async function importSessions(sessions: PortableSession[], d = db()): Promise<number> {
  let count = 0;
  await d.transaction("rw", d.sessions, d.solves, async () => {
    for (const ps of sessions) {
      const now = Date.now();
      const sid = newId();
      await d.sessions.add({ id: sid, name: ps.name, event: "333", createdAt: ps.createdAt || now, updatedAt: now });
      await d.solves.bulkAdd(
        ps.solves.map((s) => ({
          id: newId(),
          sessionId: sid,
          timeMs: s.timeMs,
          penalty: s.penalty,
          scramble: s.scramble,
          scrambleSource: s.scrambleSource ?? "imported",
          caseId: s.caseId,
          splits: s.splits,
          comment: s.comment,
          inputDevice: "keyboard" as const,
          createdAt: s.createdAt || now,
          updatedAt: now,
        })),
      );
      count += ps.solves.length;
    }
  });
  return count;
}

// ---------------- training ----------------

/** Mark cases as being learned (or not). Never downgrades an already-progressed status. */
export async function setLearning(caseIds: string[], learning: boolean, d = db()) {
  const now = Date.now();
  await d.transaction("rw", d.userAlgorithms, async () => {
    for (const caseId of caseIds) {
      const cur = await d.userAlgorithms.get(caseId);
      if (learning) {
        if (!cur || cur.status === "unlearned") await d.userAlgorithms.put({ ...(cur ?? { caseId }), caseId, status: "learning", updatedAt: now });
      } else if (cur) {
        await d.userAlgorithms.put({ ...cur, status: "unlearned", updatedAt: now });
      }
    }
  });
}

/** Mark cases as studied: they join the reviews (status "learning") and may now be quizzed. */
export async function markStudied(caseIds: string[], d = db()) {
  const now = Date.now();
  await d.transaction("rw", d.userAlgorithms, async () => {
    for (const caseId of caseIds) {
      const cur = await d.userAlgorithms.get(caseId);
      const status = !cur || cur.status === "unlearned" ? "learning" : cur.status;
      await d.userAlgorithms.put({ ...(cur ?? { caseId }), caseId, status, studiedAt: cur?.studiedAt ?? now, updatedAt: now });
    }
  });
}

/** Add or remove an algorithm set outside the user's method (e.g. CFOP F2L for a beginner's-method solver). */
export async function setSetOptIn(setId: string, on: boolean, d = db()) {
  const cur = await d.profile.get("me");
  if (!cur) return;
  const optIn = new Set(cur.optIn ?? []);
  if (on) optIn.add(setId);
  else optIn.delete(setId);
  await d.profile.put({ ...cur, optIn: [...optIn], updatedAt: Date.now() });
}

export async function learningCaseIds(d = db()): Promise<string[]> {
  return (await d.userAlgorithms.toArray()).filter((u) => u.status !== "unlearned").map((u) => u.caseId);
}

/** Apply an FSRS review for one skill of one case, log it, and refresh the case's mastery status. */
export async function recordReview(
  r: { caseId: string; skill: Skill; grade: Grade; ms?: number; mistakes?: number; at?: Date },
  d = db(),
) {
  const at = r.at ?? new Date();
  const id = `${r.caseId}:${r.skill}`;
  await d.transaction("rw", d.reviewCards, d.reviewLogs, d.userAlgorithms, async () => {
    const existing = await d.reviewCards.get(id);
    const { card } = _review(existing?.card ?? _newCard(at), r.grade, at);
    await d.reviewCards.put({ id, caseId: r.caseId, skill: r.skill, card, updatedAt: at.getTime() });
    await d.reviewLogs.add({ id: newId(), caseId: r.caseId, skill: r.skill, grade: r.grade, ms: r.ms, mistakes: r.mistakes, createdAt: at.getTime() });
    const cards = await d.reviewCards.where("caseId").equals(r.caseId).toArray();
    const bySkill = Object.fromEntries(cards.map((c) => [c.skill, c.card]));
    const cur = await d.userAlgorithms.get(r.caseId);
    const status = _deriveStatus(true, bySkill);
    await d.userAlgorithms.put({ ...(cur ?? { caseId: r.caseId }), caseId: r.caseId, status, updatedAt: at.getTime() });
  });
}

export async function setPreferredAlg(caseId: string, alg: string | undefined, d = db()) {
  const cur = await d.userAlgorithms.get(caseId);
  await d.userAlgorithms.put({ ...(cur ?? { caseId, status: "unlearned" as const }), caseId, preferredAlg: alg, updatedAt: Date.now() });
}

export async function setNotes(caseId: string, notes: string, d = db()) {
  const cur = await d.userAlgorithms.get(caseId);
  await d.userAlgorithms.put({ ...(cur ?? { caseId, status: "unlearned" as const }), caseId, notes: notes || undefined, updatedAt: Date.now() });
}

/** Toggle a plan item as completed for a day (completed items earn XP; skipped ones do not). */
export async function togglePlanItem(date: string, itemId: string, minutes: number, d = db()) {
  const cur = await d.dailyPlans.get(date);
  const completed = new Set(cur?.completed ?? []);
  if (completed.has(itemId)) completed.delete(itemId);
  else completed.add(itemId);
  await d.dailyPlans.put({ date, minutes: cur?.minutes ?? minutes, completed: [...completed], updatedAt: Date.now() });
}

export async function setPlanMinutes(date: string, minutes: number, d = db()) {
  const cur = await d.dailyPlans.get(date);
  await d.dailyPlans.put({ date, minutes, completed: cur?.completed ?? [], updatedAt: Date.now() });
}

/**
 * Save the onboarding profile and seed starting state: proved cases start as memorized (recall and
 * recognition cards with a few days of stability, so they come due soon), claimed-but-unproved cases
 * start as "learning". Never lowers a status the user already earned.
 */
export async function saveOnboarding(profile: Profile, memorized: string[], learning: string[], d = db()) {
  const now = new Date();
  await d.transaction("rw", d.profile, d.reviewCards, d.userAlgorithms, async () => {
    await d.profile.put({ ...profile, updatedAt: now.getTime() });
    for (const caseId of memorized) {
      for (const [skill, days] of [["recall", 4], ["recognition", 3]] as const) {
        const id = `${caseId}:${skill}`;
        const existing = await d.reviewCards.get(id);
        if (existing && existing.card.stability >= days) continue;
        await d.reviewCards.put({ id, caseId, skill, card: _seedCard(days, now), updatedAt: now.getTime() });
      }
      const cards = await d.reviewCards.where("caseId").equals(caseId).toArray();
      const status = _deriveStatus(true, Object.fromEntries(cards.map((c) => [c.skill, c.card])));
      const cur = await d.userAlgorithms.get(caseId);
      await d.userAlgorithms.put({ ...(cur ?? { caseId }), caseId, status, studiedAt: cur?.studiedAt ?? now.getTime(), updatedAt: now.getTime() });
    }
    // claimed but not proved: the user says they know it, so it counts as studied and goes straight to reviews
    for (const caseId of learning) {
      const cur = await d.userAlgorithms.get(caseId);
      const status = !cur || cur.status === "unlearned" ? "learning" : cur.status;
      await d.userAlgorithms.put({ ...(cur ?? { caseId }), caseId, status, studiedAt: cur?.studiedAt ?? now.getTime(), updatedAt: now.getTime() });
    }
  });
}
