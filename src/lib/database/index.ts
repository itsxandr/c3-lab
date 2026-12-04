/**
 * Offline-first local database (IndexedDB via Dexie). Supabase sync comes later;
 * every table has `updatedAt` so a sync layer can diff.
 */
import Dexie, { type EntityTable } from "dexie";
import type { Card } from "ts-fsrs";
import type { Penalty } from "@/engines/timer-engine";
import type { ScrambleSource } from "@/engines/scramble-engine";
import type { Skill } from "@/engines/retention-engine";

export interface SessionRow { id: string; name: string; event: "333"; createdAt: number; updatedAt: number }

export interface SolveRow {
  id: string;
  sessionId: string;
  timeMs: number;
  penalty: Penalty;
  scramble: string;
  scrambleSource: ScrambleSource;
  scrambleVersion?: string;
  /** Optional manual splits (cross, f2l, oll, pll) in ms. */
  splits?: { cross?: number; f2l?: number; oll?: number; pll?: number };
  inputDevice: "keyboard" | "smart-timer" | "smart-cube";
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

export class CubeLabDB extends Dexie {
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
  const now = Date.now();
  const s: SessionRow = { id: newId(), name: "Main 3x3", event: "333", createdAt: now, updatedAt: now };
  await d.sessions.add(s);
  return s;
}

/** CSV export of solves (import arrives in Milestone 2). */
export function solvesToCSV(rows: SolveRow[]): string {
  const head = "date,time_ms,penalty,scramble,source";
  const esc = (v: string) => `"${v.replaceAll('"', '""')}"`;
  return [head, ...rows.map((r) => [new Date(r.createdAt).toISOString(), r.timeMs, r.penalty, esc(r.scramble), r.scrambleSource].join(","))].join("\n");
}
