# Testing

`pnpm test` runs Vitest (Node):
- `cube-engine.test.ts` — identities, inverses, rotations, AUF, F2L/cross detection.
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
keyboard solves + persistence, 12 quick solves with no missed/double starts, short-hold rejection, penalty shortcuts + delete/undo, sessions, split mode, PLL training mode, csTimer import, 3D lab render; training: learn a set and complete a mixed review across all three skills; learn: lesson completion, Cross Lab rejects a wrong plan and accepts an optimal one.

Data generators: `pnpm gen:data` regenerates search-based datasets (cross insert catalogue).
