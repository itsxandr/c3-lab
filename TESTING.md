# Testing

`pnpm test` runs Vitest (Node):
- `cube-engine.test.ts` — identities, inverses, rotations, AUF, F2L/cross detection.
- `oll.test.ts` — 57 OLLs keep F2L, orient the whole last layer, and are 57 distinct orientation cases mod AUF.
- `f2l.test.ts` — 41 F2L cases: each case is single-slot (cross + other slots intact), the 41 pair classes are distinct, and every alg solves its case. Classes come from `f2lPairClass` in the cube engine.
- `coach-plan.test.ts` / `coach-game.test.ts` — plan rules (starter plan, anchors, due reviews, F2L bias, budget re-flow, new-learning limits), analytics, XP caps, streaks, quests, achievements, road and rank gates.
- `coach-profile.test.ts` — claim resolution (trusted vs proved-only), test-case spread, seeded cards count as memorized, goal-aware road, onboarding answers in the rank gate.
- `orientation.test.ts` — x2 keeps orientations at 0, mask follows the pieces after the turn, viewing-position colours match the cube model, look-at hints.
- `training-help.test.ts` — every case in every set has stage-specific notes, hint ladders never exceed the algorithm, recognition distractors stay in the stage.
- `cube-lab.test.ts` — notation leaves, stepping lands on the same state as the whole alg for every case, notation validation.
- `algorithms.test.ts` — every alg keeps F2L, solves its case (pre/post AUF allowed), PLLs preserve orientation and match their cycle type, all 21 PLLs distinct, alternatives solve the same case, 2-look cases have the expected orientation/permutation profile.
- `timer-engine.test.ts` — state machine, inspection penalties, Ao5/Ao12/DNF rules, formatting.
- `scramble.test.ts` — random-state scramble generation.
- `database.test.ts` — Dexie persistence (fake-indexeddb) and FSRS card storage.

- `timer-m2.test.ts` — split mode, inspection alerts, hand-calculated stats fixture (ao/mo/trim/SD/DNF), PB detection, histogram, formatting, JSON/CSV/csTimer import-export.
- `training-engine.test.ts` — case checker accepts any correct alg from any angle, rejects wrong/junk, 2-look goals; queue ordering/capping; recognition options; grading; status derivation.
- `cross-engine.test.ts` — solver optimality (no shorter solution exists) and correctness vs cubing.js on random states, colour relabelling equals cube rotation, plan checker.
- `cross-inserts.test.ts` — insert catalogue complete (17 cases), setups displace only DF, all listed solutions optimal and preserving; F2L basic inserts dataset verified separately.
- `lessons.test.ts` — every lesson demo reaches its goal from its setup.
- `case-scramble.test.ts` — training scrambles are face-turn only and reproduce their case.

End-to-end (`pnpm build && pnpm test:e2e`, Playwright; set `CHROME_PATH` to use an installed Chrome, otherwise `pnpm exec playwright install chromium` once):
keyboard solves + persistence, 12 quick solves with no missed/double starts, short-hold rejection, penalty shortcuts + delete/undo, sessions, split mode, PLL training mode, csTimer import, 3D lab render; training: learn a set and complete a mixed review across all three skills; onboarding: goal/level/skills/algorithms/typed test then personalised plan; training help: study step for new cards, hints and Show algorithm count as lapses; coach: starter plan, budget re-flow, XP on completion, due reviews in plan, progress page; learn: lesson completion, Cross Lab rejects a wrong plan and accepts an optimal one.

Data generators: `pnpm gen:data` regenerates search-based datasets (cross insert catalogue).

## Arrows and layouts
- `tests/arrows.test.ts`: cycle shapes (T, H, U, A), textbook T-perm geometry, every PLL/2-look PLL case has arrows.
- `e2e/responsive.spec.ts`: no sideways scrolling on every route at phone, iPad portrait/landscape and desktop; correct nav per size; arrows present on PLL pictures only.

## Account sync
- `tests/sync.test.ts`: queue/push/pull, edits, deletes, conflicts, first sign-in migration, merging per-device default sessions, unique session names.
- `e2e/sync.spec.ts`: two browser contexts on one account against an in-memory fake Supabase (request interception). Build with `NEXT_PUBLIC_SUPABASE_URL=https://fake.supabase.test NEXT_PUBLIC_SUPABASE_ANON_KEY=test pnpm build`, then `E2E_FAKE_SUPABASE=1 pnpm test:e2e`. Skipped otherwise.
