# Spec: Today's Training Plan

Status: draft · Milestone 7 (adaptive), with a static starter version shipped in v0.1 dashboard.

## Purpose
Answer "what should I practise right now?" every time the app opens. The plan turns stored performance data into a short, ordered list of drills that fit a chosen session length, biased toward the biggest time losses on the road to sub-20.

## Inputs
| Signal | Source | Used for |
|---|---|---|
| Recent solve times (Ao12, Ao50, std dev) | `solves` | Overall level, consistency |
| Manual splits (cross / F2L / OLL / PLL) | `solves.splits` (optional) | Stage weakness |
| Cross trainer results (moves, time, matched optimal?) | Cross Lab sessions (Milestone 3) | Cross efficiency |
| FSRS cards due, per skill (recognition / recall / execution) | `reviewCards` | Review load |
| Review logs: failure rate, slow recognitions | `reviewLogs` | Weak cases |
| Current rank + unlearned next cases | `userAlgorithms` | New learning |
| Available time (default 35 min, user-adjustable 10–90) | settings | Budget |

## Output
An ordered list of `PlanItem { kind, title, reason, minutes, target, link }` where `kind` is one of: `cross`, `f2l`, `review` (FSRS due), `learn-new`, `recognition-drill`, `execution-drill`, `timed-solves`, `review-mistakes`. Each item says *why* it is there in one line ("Gc recognition averaged 3.4 s, target 1.5 s").

## Algorithm (v1, rule-based, transparent)
1. **Fixed anchors:** timed solves always ≥ 25% of the session (apply skills under time); FSRS due reviews always included if any are due (capped at 30% of time, rest rolled to tomorrow).
2. **Stage weights:** expected stage share at the user's level, from the plan: at 40–60 s F2L should be ~50%, cross ~10%, OLL ~15%, PLL ~15%, transitions ~10%. Compare against actual splits when available; stages over their share get weight ∝ overage. Without splits, use rank defaults (Rank 1: cross 15%, F2L 35%, 2-look 25%, solves 25%).
3. **Weak cases:** top 3 cases by `failureRate × recency` or slow recognition become a `recognition-drill` / `execution-drill` item.
4. **New learning:** if review load < 10 min and recall accuracy on learning cases ≥ 80%, add one `learn-new` item for the next case in the rank curriculum (never more than 2 new cases per day).
5. **Round** each item to whole minutes (min 3), trim lowest-weight items to fit the budget.
6. **Rank advancement prompt** when assessment thresholds are met (e.g. Rank 1 → 2: Ao12 < 50 s and cross ≤ 8 moves avg in Cross Lab).

## UX
- Dashboard card: ordered items with minutes, a "Start session" button that walks through items in order, each opening the right screen pre-configured (e.g. timer in PLL-training mode with the weak cases).
- Each item can be skipped or swapped; durations editable; total updates live.
- Completion ticks items off; finishing all items gives XP (only for completed drills, per the gamification rule).
- "Why this plan?" disclosure shows the signals used.

## Data
`training_sessions { id, date, plannedItems[], completedItems[], minutesPlanned, minutesDone }`. Plan is generated once per day (or on demand) and stored so progress survives refresh.

## Acceptance
- With zero data, shows the Rank 1 starter plan (as in v0.1).
- With splits showing F2L > 60% of solve time, F2L gets the largest non-anchor block.
- Due FSRS reviews always appear when present.
- Changing the time budget re-flows minutes without reordering anchors.
- Pure function `buildPlan(inputs, budget) → PlanItem[]` with unit tests for each rule above.
