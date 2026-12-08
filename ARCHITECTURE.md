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
    training-engine/   review queue, case presentation, recognition options, grading, mastery status;
                       curriculum.ts decides which sets are trained from the onboarding method (+ opt-ins) and which cases are quizzable (studied only)
    cross-engine/      optimal cross solver (IDA*, pair pruning), colour relabelling, plan checking
    cube-engine/case-check.ts  checks ANY typed algorithm against a case goal on cube state
  data/algorithms/     Canonical algorithm data (zod schema), 2-look OLL/PLL, full PLL
  data/cross-inserts/  search-generated cross insert catalogue (scripts/gen-cross-inserts.gen.ts)
  data/f2l-inserts/    F2L basic insertions (separate dataset)
  data/lessons/        lesson content with verified demos
  lib/database/        Dexie (IndexedDB) offline-first store + session/import/export helpers
  hooks/use-timer.ts   Wires timer engine to keyboard/touch, scrambles, alerts, shortcuts and Dexie
  stores/              zustand: persisted settings (incl. key bindings), UI state (focus mode, toasts)
e2e/                   Playwright end-to-end tests
tests/                 Vitest suites
docs/specs/            Feature specs
```

Data flow: UI → engines (pure) → Dexie. Supabase sync (later) diffs on `updatedAt`. The 3D view only renders; correctness is decided by the cube engine and its tests.

Timer inputs are abstract `press / release / cancel` events, so a future Bluetooth smart timer adapter plugs in without changing the engine.

Rendering cost: the timer's animation-frame loop only re-renders while the clock visibly moves (inspection or a running solve); idle and stopped states render once. Stats, the solve list and the charts are memoised on the solves array, and rolling averages slide a sorted window (no per-window re-sort). Re-rendering every frame while idle used to starve page navigation for seconds.


## Coach engine (Milestone 7)
`src/engines/coach-engine`: `analytics.ts` (stage shares, weak cases, cross stats), `plan.ts` (`buildPlan`), `progress.ts` (Road to Sub-20, rank gates), `gamification.ts` (XP, levels, streaks, quests, achievements). All pure functions over plain data; `src/hooks/use-coach.ts` loads Dexie tables and calls them.

## Responsive shell
`components/nav.tsx` renders DesktopSidebar, TabletRail and PhoneNav; CSS breakpoints (md=768, xl=1280) pick one. `components/training/pll-arrows.tsx` overlays arrows on cubing's 2D-LL SVG (viewBox -16..272).
