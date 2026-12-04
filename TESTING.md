# Testing

`pnpm test` runs Vitest (Node):
- `cube-engine.test.ts` — identities, inverses, rotations, AUF, F2L/cross detection.
- `algorithms.test.ts` — every alg keeps F2L, solves its case (pre/post AUF allowed), PLLs preserve orientation and match their cycle type, all 21 PLLs distinct, alternatives solve the same case, 2-look cases have the expected orientation/permutation profile.
- `timer-engine.test.ts` — state machine, inspection penalties, Ao5/Ao12/DNF rules, formatting.
- `scramble.test.ts` — random-state scramble generation.
- `database.test.ts` — Dexie persistence (fake-indexeddb) and FSRS card storage.

Planned: Playwright end-to-end (keyboard solve flow, persistence, offline). A manual browser check of timer + 3D Lab was done for v0.1.
