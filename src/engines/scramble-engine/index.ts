/**
 * Scramble engine. Competition-style scrambles are random-state; training scrambles set up a
 * specific case and are labelled "case-setup". Providers are swappable (TNoodle later).
 */
import { ALL_CASES, F2L, OLL, PLL, TWO_LOOK_OLL, TWO_LOOK_PLL, type AlgorithmCase } from "@/data/algorithms";
import { invertAlg } from "@/engines/cube-engine";

export type ScrambleSource = "cubing.js" | "tnoodle" | "case-setup" | "imported";

export interface Scramble {
  scramble: string;
  event: "333";
  source: ScrambleSource;
  version?: string;
  /** true for competition-style random-state; false for training setups. */
  randomState: boolean;
  /** for training scrambles: the case being trained (hidden until after the solve) */
  caseId?: string;
  generatedAt: number;
}

export interface ScrambleProvider {
  readonly id: ScrambleSource;
  generate(event: "333"): Promise<Scramble>;
}

export const CUBING_VERSION = "0.66";

// ---------- training modes ----------
export type TrainingMode = "333" | "pll" | "oll" | "f2l" | "2lk-oll" | "2lk-pll";
export const TRAINING_MODES: { id: TrainingMode; label: string; cases: AlgorithmCase[] }[] = [
  { id: "333", label: "3x3 (random-state)", cases: [] },
  { id: "pll", label: "PLL training (21)", cases: PLL },
  { id: "oll", label: "OLL training (57)", cases: OLL },
  { id: "f2l", label: "F2L training (41, FR slot)", cases: F2L },
  { id: "2lk-oll", label: "2-Look OLL training (10)", cases: TWO_LOOK_OLL },
  { id: "2lk-pll", label: "2-Look PLL training (6)", cases: TWO_LOOK_PLL },
];

export function caseName(caseId: string | undefined): string | undefined {
  const c = ALL_CASES.find((x) => x.id === caseId);
  return c ? `${c.stage.toUpperCase()} · ${c.name}` : undefined;
}

// ---------- browser queue (random-state) ----------
const QUEUE_KEY = "c3lab.scrambleQueue";
const QUEUE_TARGET = 25;

function readQueue(): string[] {
  try {
    return JSON.parse(localStorage.getItem(QUEUE_KEY) ?? "[]");
  } catch {
    return [];
  }
}

async function refill(): Promise<void> {
  const q = readQueue();
  if (q.length >= QUEUE_TARGET) return;
  const res = await fetch(`/api/scramble?n=${QUEUE_TARGET - q.length}`);
  if (!res.ok) throw new Error(`scramble API ${res.status}`);
  const { scrambles } = (await res.json()) as { scrambles: string[] };
  localStorage.setItem(QUEUE_KEY, JSON.stringify([...readQueue(), ...scrambles]));
}

/**
 * Browser: take from a prefetched queue of server-generated random-state scrambles (works offline
 * while the queue lasts). Node (tests/server): call cubing.js directly.
 */
export const cubingJsProvider: ScrambleProvider = {
  id: "cubing.js",
  async generate(event) {
    let scramble: string;
    if (typeof window === "undefined") {
      const { randomScrambleForEvent } = await import("cubing/scramble");
      scramble = (await randomScrambleForEvent(event)).toString();
    } else {
      let q = readQueue();
      if (q.length === 0) {
        await refill();
        q = readQueue();
      }
      scramble = q.shift()!;
      localStorage.setItem(QUEUE_KEY, JSON.stringify(q));
      if (q.length < QUEUE_TARGET / 2) refill().catch(() => {});
    }
    return { scramble, event, source: "cubing.js", version: CUBING_VERSION, randomState: true, generatedAt: Date.now() };
  },
};

/** Face-turn setup for one specific case (server-solved); falls back to the raw setup offline. */
export async function caseSetupScramble(caseId: string): Promise<string> {
  const c = ALL_CASES.find((x) => x.id === caseId);
  try {
    const res = await fetch(`/api/scramble?case=${caseId}`);
    if (!res.ok) throw new Error(String(res.status));
    return (await res.json()).scrambles[0].scramble;
  } catch {
    return c ? (c.setup ?? invertAlg(c.algs[0])) : "";
  }
}

/** Training scramble for a random case of the mode. Falls back to the raw setup when offline. */
export async function trainingScramble(mode: Exclude<TrainingMode, "333">): Promise<Scramble> {
  const cases = TRAINING_MODES.find((m) => m.id === mode)!.cases;
  const c = cases[Math.floor(Math.random() * cases.length)];
  let scramble: string;
  try {
    const res = await fetch(`/api/scramble?case=${c.id}`);
    if (!res.ok) throw new Error(String(res.status));
    scramble = (await res.json()).scrambles[0].scramble;
  } catch {
    scramble = c.setup ?? invertAlg(c.algs[0]);
  }
  return { scramble, event: "333", source: "case-setup", randomState: false, caseId: c.id, generatedAt: Date.now() };
}

export async function nextScramble(mode: TrainingMode): Promise<Scramble> {
  return mode === "333" ? cubingJsProvider.generate("333") : trainingScramble(mode);
}

/** Placeholder seam for a future TNoodle service (Milestone 7). Not wired up on purpose. */
export function tnoodleProvider(baseUrl: string): ScrambleProvider {
  return {
    id: "tnoodle",
    async generate() {
      throw new Error(`TNoodle provider not implemented yet (${baseUrl})`);
    },
  };
}
