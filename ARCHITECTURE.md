# Architecture

```
src/
  app/                 Next.js App Router pages: dashboard, timer, learn, algorithms, cube-lab, training, progress, settings
    api/scramble/      Server-side random-state scramble generation (cubing.js in Node)
  components/          UI: nav, cards, timer view, Twisty (cubing.js <twisty-player> wrapper)
  engines/             Framework-free logic, fully unit-tested
    cube-engine/       cubing.js KPuzzle wrapper: apply algs, normalise orientation, solved/F2L/cross checks, LL profile & cycles
    scramble-engine/   ScrambleProvider interface; cubing.js provider (queue + API); TNoodle seam; case-setup scrambles
    timer-engine/      Timer state machine, WCA inspection penalties, Ao-N / PB statistics, formatting
    retention-engine/  FSRS (ts-fsrs) wrapper, grading from timed reviews
  data/algorithms/     Canonical algorithm data (zod schema), 2-look OLL/PLL, full PLL
  lib/database/        Dexie (IndexedDB) offline-first store
tests/                 Vitest suites
docs/specs/            Feature specs
```

Data flow: UI → engines (pure) → Dexie. Supabase sync (later) diffs on `updatedAt`. The 3D view only renders; correctness is decided by the cube engine and its tests.

Timer inputs are abstract `press / release / cancel` events, so a future Bluetooth smart timer adapter plugs in without changing the engine.
