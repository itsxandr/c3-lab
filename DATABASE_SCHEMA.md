# Database schema (Dexie / IndexedDB, v3)

| Table | Key | Indexes | Notes |
|---|---|---|---|
| sessions | id | createdAt | name, event "333" |
| solves | id | sessionId, createdAt, [sessionId+createdAt], caseId (v2) | timeMs, penalty (none/+2/DNF), scramble, scrambleSource (cubing.js / case-setup / imported), scrambleVersion, caseId?, splits? {cross,f2l,oll,pll}, inputDevice (keyboard / touch / smart-timer / smart-cube), comment |
| userAlgorithms | caseId | status | status ladder unlearned→mastered, preferredAlg, notes |
| reviewCards | id (`caseId:skill`) | caseId, skill, card.due | FSRS card per case per skill (recognition/recall/execution) |
| reviewLogs | id | caseId, skill, createdAt | grade, ms, mistakes |
| crossAttempts (v3) | id | createdAt, mode | mode (inspection/drill), color, scramble, plan, solved, length, optimal, ms |
| lessonProgress (v3) | lessonId | | completedAt |

Canonical algorithm definitions live in `src/data/algorithms` (versioned in git), never in the DB.

Planned (Supabase/Postgres mirror): users, algorithms, algorithm_variants, user_algorithms, algorithm_reviews, training_sessions, solves, scrambles, achievements, user_stats, goals.

Settings (incl. key bindings, current session, training mode) live in localStorage (`c3lab.settings`, zustand persist); the random-state scramble queue in `c3lab.scrambleQueue`.


## v4 (Milestone 7)
`dailyPlans` (key `date`, local day): `{ date, minutes, completed: string[], updatedAt }`. The plan itself is derived from the other tables on every load; only the chosen length and completed item ids are stored. XP, level, streak, quests and achievements are derived too (nothing to drift).

## v5
`profile` (key `id` = "me"): `{ goalMs, startAvgMs, cross, f2l, dailyMinutes, claimed[], proved[], completedAt }`. Written by the onboarding; it also seeds `reviewCards` (recall 4 d, recognition 3 d) and `userAlgorithms` for known cases.
