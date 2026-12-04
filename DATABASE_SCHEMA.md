# Database schema (Dexie / IndexedDB, v1)

| Table | Key | Indexes | Notes |
|---|---|---|---|
| sessions | id | createdAt | name, event "333" |
| solves | id | sessionId, createdAt, [sessionId+createdAt] | timeMs, penalty (none/+2/DNF), scramble, scrambleSource, scrambleVersion, splits?, inputDevice (keyboard / smart-timer / smart-cube), comment |
| userAlgorithms | caseId | status | status ladder unlearned→mastered, preferredAlg, notes |
| reviewCards | id (`caseId:skill`) | caseId, skill, card.due | FSRS card per case per skill (recognition/recall/execution) |
| reviewLogs | id | caseId, skill, createdAt | grade, ms, mistakes |

Canonical algorithm definitions live in `src/data/algorithms` (versioned in git), never in the DB.

Planned (Supabase/Postgres mirror): users, algorithms, algorithm_variants, user_algorithms, algorithm_reviews, training_sessions, solves, scrambles, achievements, user_stats, goals.
