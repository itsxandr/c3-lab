# Architecture

```
src/
  app/                 Next.js App Router pages: dashboard, timer, learn, algorithms, cube-lab, training, progress, settings
    api/scramble/      Server-side random-state scramble generation (cubing.js in Node)
  components/          UI: nav, cards, timer view, Twisty (cubing.js <twisty-player> wrapper)
  engines/             Framework-free logic, fully unit-tested
    cube-engine/       cubing.js KPuzzle wrapper: apply algs, normalise orientation, solved/F2L/cross checks, LL profile & cycles
    scramble-engine/   ScrambleProvider; random-state queue via /api/scramble; training modes; case-scramble.ts (server: solve case state → face-turn scramble); TNoodle seam
    timer-engine/      machine.ts (state machine, inspection, splits), stats.ts (ao/mo/SD/PB/histogram), format.ts, import-export.ts (JSON/CSV/csTimer)
    retention-engine/  FSRS (ts-fsrs) wrapper, grading from timed reviews
  data/algorithms/     Canonical algorithm data (zod schema), 2-look OLL/PLL, full PLL
  lib/database/        Dexie (IndexedDB) offline-first store + session/import/export helpers
  hooks/use-timer.ts   Wires timer engine to keyboard/touch, scrambles, alerts, shortcuts and Dexie
  stores/              zustand: persisted settings (incl. key bindings), UI state (focus mode, toasts)
e2e/                   Playwright end-to-end tests
tests/                 Vitest suites
docs/specs/            Feature specs
```

Data flow: UI → engines (pure) → Dexie. Supabase sync (later) diffs on `updatedAt`. The 3D view only renders; correctness is decided by the cube engine and its tests.

Timer inputs are abstract `press / release / cancel` events, so a future Bluetooth smart timer adapter plugs in without changing the engine.
