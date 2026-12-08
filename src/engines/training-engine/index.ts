/**
 * Training engine (pure): builds review queues from FSRS cards, presents cases at random
 * angles, grades reviews, and derives an algorithm's mastery status from its three skills.
 */
import type { Card, Grade } from "ts-fsrs";
import { State } from "ts-fsrs";
import { ALL_CASES, type AlgorithmCase } from "@/data/algorithms";
import { invertAlg } from "@/engines/cube-engine";
import { gradeFromReview, Rating, type Skill } from "@/engines/retention-engine";

export const SKILLS: Skill[] = ["recognition", "recall", "execution"];

export interface QueueItem {
  caseId: string;
  skill: Skill;
  isNew: boolean;
  due: number;
}

export interface CardLike {
  caseId: string;
  skill: Skill;
  card: Pick<Card, "due" | "state" | "stability" | "reps">;
}

/**
 * Due reviews first (most overdue first), then up to `newLimit` new cards for learning cases
 * that don't have a card for that skill yet. Shuffled within each group so the order can't be
 * memorised. `skills` narrows to one mode.
 */
export function buildQueue(opts: {
  learning: string[];
  cards: CardLike[];
  now: number;
  newLimit: number;
  skills?: Skill[];
  rng?: () => number;
}): QueueItem[] {
  const rng = opts.rng ?? Math.random;
  const skills = opts.skills ?? SKILLS;
  const byKey = new Map(opts.cards.map((c) => [`${c.caseId}:${c.skill}`, c]));
  const due: QueueItem[] = [];
  const fresh: QueueItem[] = [];
  for (const caseId of opts.learning) {
    for (const skill of skills) {
      const c = byKey.get(`${caseId}:${skill}`);
      if (!c) fresh.push({ caseId, skill, isNew: true, due: opts.now });
      else if (new Date(c.card.due).getTime() <= opts.now) due.push({ caseId, skill, isNew: false, due: new Date(c.card.due).getTime() });
    }
  }
  return [...shuffle(due, rng), ...shuffle(fresh, rng).slice(0, Math.max(0, opts.newLimit))];
}

export function shuffle<T>(xs: T[], rng: () => number = Math.random): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const AUFS = ["", "U", "U2", "U'"];

/** Setup that shows the case from a random angle (and with a random AUF where it doesn't matter). */
export function presentCase(c: AlgorithmCase, rng: () => number = Math.random): string {
  const pick = () => AUFS[Math.floor(rng() * 4)];
  const core = c.setup ?? invertAlg(c.algs[0]);
  if (c.stage === "f2l" || c.stage === "lbl") return core; // slot cases: keep the slot at front-right
  return `${pick()} ${core} ${pick()}`.trim();
}

/** Multiple-choice options for recognition: the right case + n-1 distractors from the same set. */
export function recognitionOptions(c: AlgorithmCase, pool: AlgorithmCase[], n = 4, rng: () => number = Math.random): AlgorithmCase[] {
  const same = pool.filter((x) => x.stage === c.stage && x.id !== c.id);
  const sameGroup = shuffle(same.filter((x) => x.group === c.group), rng);
  const others = shuffle(same.filter((x) => x.group !== c.group), rng);
  return shuffle([c, ...[...sameGroup, ...others].slice(0, n - 1)], rng);
}

/** Target times (ms) used to turn timed reviews into FSRS grades. */
export function targetMs(skill: Skill, c: AlgorithmCase): number {
  if (skill === "recognition") return 2500;
  if (skill === "recall") return 20000;
  const moves = c.algs[0].split(/\s+/).filter((m) => !/^[xyz]/.test(m)).length;
  return Math.max(2000, moves * 250); // ~4 TPS target for execution
}

export function suggestGrade(skill: Skill, c: AlgorithmCase, correct: boolean, ms: number): Grade {
  return gradeFromReview({ correct, ms, targetMs: targetMs(skill, c) });
}

export const GRADE_LABELS: Record<number, string> = { [Rating.Again]: "Again", [Rating.Hard]: "Hard", [Rating.Good]: "Good", [Rating.Easy]: "Easy" };

export type Status = "unlearned" | "learning" | "recognized" | "memorized" | "consistent" | "mastered";
export const STATUS_ORDER: Status[] = ["unlearned", "learning", "recognized", "memorized", "consistent", "mastered"];

/**
 * Mastery from the three skills' FSRS stability (days). Recognition, recall and execution
 * are independent: a fast recognizer with no recall stays "recognized".
 */
export function deriveStatus(learning: boolean, cards: Partial<Record<Skill, Pick<Card, "stability" | "state" | "reps">>>): Status {
  const stab = (s: Skill) => {
    const c = cards[s];
    return c && c.reps > 0 && c.state !== State.New ? c.stability : 0;
  };
  const r = stab("recognition");
  const m = stab("recall");
  const e = stab("execution");
  if (r >= 21 && m >= 21 && e >= 21) return "mastered";
  if (m >= 7 && e >= 7) return "consistent";
  if (m >= 3) return "memorized";
  if (r >= 2) return "recognized";
  if (learning || r || m || e) return "learning";
  return "unlearned";
}

export function caseById(id: string): AlgorithmCase | undefined {
  return ALL_CASES.find((c) => c.id === id);
}
