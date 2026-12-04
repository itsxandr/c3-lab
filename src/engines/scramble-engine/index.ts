/**
 * Scramble engine. Competition-style scrambles are random-state.
 * Providers are swappable so TNoodle can be added later without touching the timer.
 */
export type ScrambleSource = "cubing.js" | "tnoodle" | "case-setup";

export interface Scramble {
  scramble: string;
  event: "333";
  source: ScrambleSource;
  version?: string;
  /** true for competition-style random-state; false for training setups (labelled separately). */
  randomState: boolean;
  generatedAt: number;
}

export interface ScrambleProvider {
  readonly id: ScrambleSource;
  generate(event: "333"): Promise<Scramble>;
}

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

/** Placeholder seam for a future TNoodle service (Milestone 7). Not wired up yet on purpose. */
export function tnoodleProvider(baseUrl: string): ScrambleProvider {
  return {
    id: "tnoodle",
    async generate() {
      throw new Error(`TNoodle provider not implemented yet (${baseUrl})`);
    },
  };
}

/** Training setups (e.g. a PLL case) are NOT competition scrambles and are labelled as such. */
export function caseSetupScramble(setup: string): Scramble {
  return { scramble: setup, event: "333", source: "case-setup", randomState: false, generatedAt: Date.now() };
}

export const CUBING_VERSION = "0.66";
