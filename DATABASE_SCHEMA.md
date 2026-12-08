# Database schema (Dexie / IndexedDB, v3)

| Table | Key | Indexes | Notes |
|---|---|---|---|
| sessions | id | createdAt | name, event "333" |
| solves | id | sessionId, createdAt, [sessionId+createdAt], caseId (v2) | timeMs, penalty (none/+2/DNF), scramble, scrambleSource (cubing.js / case-setup / imported), scrambleVersion, caseId?, splits? {cross,f2l,oll,pll}, inputDevice (keyboard / touch / smart-timer / smart-cube), comment |
| userAlgorithms | caseId | status | status ladder unlearned→mastered, preferredAlg, notes, studiedAt (set in study mode; only studied cases are quizzed) |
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
`profile` (key `id` = "me"): `{ goalMs, startAvgMs, cross, f2l, dailyMinutes, claimed[], proved[], optIn[], completedAt }`. `f2l` picks the training track (`layer-by-layer` = beginner's method); `optIn` lists sets outside the method the user added (e.g. CFOP F2L). Written by the onboarding; it also seeds `reviewCards` (recall 4 d, recognition 3 d) and `userAlgorithms` for known cases.

## Accounts and sync (Supabase)
`supabase/migrations/0001_user_data.sql`: one generic table `user_data(user_id, kind, id, data jsonb, deleted, updated_at)` with row-level security (each user sees only their rows). `kind` is the Dexie table name, `id` its primary key. Deletes are tombstones; last write wins; `updated_at` is set by the server and is the pull cursor.
Local side: Dexie v6 adds `syncQueue`; table hooks queue every change (`CubeLabDB.markDirty`). `src/lib/sync/engine.ts` pushes the queue then pulls changes; `manager.ts` handles auth, first sign-in migration of local data, account switching (wipes local) and triggers (3 s after a change, on focus, online, every 60 s). Env: NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY; without them accounts are off and the app is local-only. Settings/shortcuts are not synced yet.
