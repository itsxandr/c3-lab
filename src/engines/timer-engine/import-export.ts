/**
 * Import / export formats. Pure functions (no DB access) so they are easy to test.
 * - c³ Lab JSON (lossless round-trip)
 * - CSV (export only, for spreadsheets)
 * - csTimer export file (import): {"session1": [[[penalty, timeMs], scramble, comment, unixSeconds], ...], "properties": {"sessionData": "..."}}
 *   csTimer penalties: 0 = OK, 2000 = +2, -1 = DNF.
 */
import { z } from "zod";
import type { Penalty } from "./machine";

export interface PortableSolve {
  timeMs: number;
  penalty: Penalty;
  scramble: string;
  comment?: string;
  createdAt: number;
  splits?: { cross?: number; f2l?: number; oll?: number; pll?: number };
  scrambleSource?: "cubing.js" | "tnoodle" | "case-setup" | "imported";
  caseId?: string;
}

export interface PortableSession {
  name: string;
  createdAt: number;
  solves: PortableSolve[];
}

const PenaltyZ = z.enum(["none", "+2", "DNF"]);
const C3ExportZ = z.object({
  app: z.literal("c3-lab"),
  version: z.literal(1),
  exportedAt: z.number(),
  sessions: z.array(
    z.object({
      name: z.string(),
      createdAt: z.number(),
      solves: z.array(
        z.object({
          timeMs: z.number().nonnegative(),
          penalty: PenaltyZ,
          scramble: z.string(),
          comment: z.string().optional(),
          createdAt: z.number(),
          splits: z.record(z.string(), z.number()).optional(),
          scrambleSource: z.enum(["cubing.js", "tnoodle", "case-setup", "imported"]).optional(),
          caseId: z.string().optional(),
        }),
      ),
    }),
  ),
});

export function toC3Json(sessions: PortableSession[], exportedAt = Date.now()): string {
  return JSON.stringify({ app: "c3-lab", version: 1, exportedAt, sessions }, null, 2);
}

export function solvesToCsv(sessionName: string, solves: PortableSolve[]): string {
  const esc = (v: string) => `"${v.replaceAll('"', '""')}"`;
  const head = "session,date,time_ms,penalty,result_ms,scramble,comment,cross_ms,f2l_ms,oll_ms,pll_ms";
  const rows = solves.map((s) =>
    [
      esc(sessionName),
      new Date(s.createdAt).toISOString(),
      s.timeMs,
      s.penalty,
      s.penalty === "DNF" ? "" : s.timeMs + (s.penalty === "+2" ? 2000 : 0),
      esc(s.scramble),
      esc(s.comment ?? ""),
      s.splits?.cross ?? "",
      s.splits?.f2l ?? "",
      s.splits?.oll ?? "",
      s.splits?.pll ?? "",
    ].join(","),
  );
  return [head, ...rows].join("\n");
}

export type ImportResult = { format: "c3-lab" | "cstimer"; sessions: PortableSession[] };

/** Detects and parses a c³ Lab JSON export or a csTimer export. Throws with a readable message. */
export function parseImport(text: string): ImportResult {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error("File is not valid JSON. Supported: c³ Lab JSON export or csTimer export (.txt).");
  }
  const c3 = C3ExportZ.safeParse(data);
  if (c3.success) return { format: "c3-lab", sessions: c3.data.sessions as PortableSession[] };
  if (data && typeof data === "object" && Object.keys(data).some((k) => /^session\d+$/.test(k))) {
    return { format: "cstimer", sessions: parseCsTimer(data as Record<string, unknown>) };
  }
  throw new Error("Unrecognised file. Supported: c³ Lab JSON export or csTimer export (.txt).");
}

function parseCsTimer(data: Record<string, unknown>): PortableSession[] {
  let meta: Record<string, { name?: string | number }> = {};
  const props = data.properties as Record<string, unknown> | undefined;
  if (props?.sessionData) {
    try {
      meta = typeof props.sessionData === "string" ? JSON.parse(props.sessionData) : (props.sessionData as typeof meta);
    } catch {
      meta = {};
    }
  }
  const out: PortableSession[] = [];
  const keys = Object.keys(data)
    .filter((k) => /^session\d+$/.test(k))
    .sort((a, b) => Number(a.slice(7)) - Number(b.slice(7)));
  for (const k of keys) {
    const raw = data[k];
    const list: unknown[] = typeof raw === "string" ? JSON.parse(raw) : Array.isArray(raw) ? raw : [];
    const idx = k.slice(7);
    const solves: PortableSolve[] = [];
    for (const entry of list) {
      if (!Array.isArray(entry) || !Array.isArray(entry[0])) continue;
      const [pen, time] = entry[0] as number[];
      if (typeof time !== "number") continue;
      const penalty: Penalty = pen === -1 ? "DNF" : pen > 0 ? "+2" : "none";
      solves.push({
        timeMs: time,
        penalty,
        scramble: typeof entry[1] === "string" ? entry[1] : "",
        comment: typeof entry[2] === "string" && entry[2] ? entry[2] : undefined,
        createdAt: typeof entry[3] === "number" ? entry[3] * 1000 : 0,
        scrambleSource: "imported",
      });
    }
    if (!solves.length) continue;
    const name = meta[idx]?.name;
    out.push({
      name: `csTimer: ${name !== undefined && name !== "" ? String(name) : `Session ${idx}`}`,
      createdAt: Math.min(...solves.map((s) => s.createdAt || Date.now())),
      solves,
    });
  }
  return out;
}
