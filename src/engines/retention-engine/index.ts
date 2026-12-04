/**
 * Retention engine: FSRS scheduling, with recognition / recall / execution tracked as
 * separate skills (one FSRS card per skill per algorithm case).
 */
import { createEmptyCard, fsrs, Rating, type Card, type Grade } from "ts-fsrs";

export type Skill = "recognition" | "recall" | "execution";
export { Rating };

const scheduler = fsrs({ enable_fuzz: true });

export function newCard(now = new Date()): Card {
  return createEmptyCard(now);
}

export function review(card: Card, grade: Grade, now = new Date()) {
  return scheduler.next(card, now, grade);
}

export function retrievability(card: Card, now = new Date()): number {
  return scheduler.retrievability(card, now);
}

/** Map a timed review to an FSRS grade. Thresholds are per-skill and adjustable. */
export function gradeFromReview(opts: { correct: boolean; ms: number; targetMs: number }): Grade {
  if (!opts.correct) return Rating.Again;
  if (opts.ms > opts.targetMs * 2) return Rating.Hard;
  if (opts.ms < opts.targetMs * 0.6) return Rating.Easy;
  return Rating.Good;
}
