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

/**
 * A review-state card for something the user already knows (onboarding). Stability is in days and
 * decides the mastery status (see deriveStatus); the card becomes due after that many days.
 */
export function seedCard(stabilityDays: number, now = new Date()): Card {
  const first = scheduler.next(createEmptyCard(now), now, Rating.Good).card;
  return {
    ...first,
    state: 2, // State.Review
    stability: stabilityDays,
    scheduled_days: Math.max(1, Math.round(stabilityDays)),
    due: new Date(now.getTime() + stabilityDays * 86_400_000),
    reps: Math.max(1, first.reps),
  };
}
