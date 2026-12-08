# Roadmap

1. **Foundation** — ✅ v0.1: Next.js/TS/Tailwind, dark design system, nav, dashboard, Dexie DB, cubing.js engine, cube-state tests, spacebar timer, random-state scrambles, 3D Lab, 2-look + full PLL machine-validated. Remaining: Supabase project + auth, PWA manifest/service worker.
2. **Professional timer** — ✅ docs/specs/milestone-2-timer.md: settings (inspection, alerts, hold time, precision, stop key, hide time, split mode, size), focus/fullscreen, touch pad, sessions (create/rename/delete/move), full stats (mo3, ao5–ao1000, mean, SD, DNF rate, PB detection), time graph + histogram, solve detail modal with 3D scramble view, PLL / 2-look training scrambles (face-turn, labelled), 2D scramble image, CSV/JSON export, c³ Lab JSON + csTimer import, configurable shortcuts. Live: https://c3-lab.vercel.app
3. **CFOP Foundations** — ✅ /learn: 8 lessons (cross 1–5, F2L basic insertions + intuitive pairing, 2-look LL) with demos verified on cube state; Cross Lab (inspection trainer with optimal IDA* cross solver, per-colour optimal lengths, last-edge drill, attempt history); search-generated cross insert catalogue (17 cases) kept separate from the F2L basic-insert dataset
4. **3D Algorithm Lab** — ✅ /cube-lab: move-synced notation highlighting (driven by the cubing.js playhead), play/pause, step, scrub, click-to-jump, P / ←/→ / Home / End shortcuts, speed, custom alg + setup input with notation validation, preferred algorithm and notes per case. Step-sync verified against cube state in tests/cube-lab.test.ts + e2e/cube-lab.spec.ts
5. **Memorization** — ✅ /training: learn sets, FSRS queue (due first, capped new), mixed review, recognition (multiple choice, timed), recall (typed alg checked on cube state; any correct alg accepted), execution (face-turn setup + timed on physical cube), guided mode, per-skill retention %, status ladder derived from the three skills
6. **Full CFOP** — ✅ all 57 OLL (standard numbering) and all 41 F2L cases for the FR slot, in the Algorithms browser, 3D Lab, training (recognition / recall / execution) and training scrambles. OLL: tests check F2L preserved, whole LL oriented, 57 distinct cases mod AUF. F2L: 41 pair classes enumerated from the cube model, each with a search-generated shortest <R,U,F> solution (`pnpm gen:data`), verified on cube state. Still open: human cross-check of OLL/F2L naming, community-preferred F2L alternatives, finger tricks
7. **Adaptive coaching + gamification** — ✅ `src/engines/coach-engine` (pure, unit-tested): rule-based Today's Training Plan (`buildPlan`: due reviews first, ≥25% timed solves, stage weights from splits or rank, weak-case drills, ≤2 new algs/day), analytics (stage shares, weak cases, cross efficiency), Road to Sub-20 milestones, soft-gated ranks 1–5, XP / levels / streaks / daily quests / achievements derived from stored data. UI: live plan on the dashboard (adjustable length, tick items for XP, “why this plan?”) and a full /progress page. Next: Supabase sync, smart timer/cube, TNoodle
Later: Bluetooth smart timer & smart cube, TNoodle, competition mode.

**Onboarding** — ✅ /onboarding (banner on the dashboard until done, redo from Settings): goal, current average, cross/F2L level, which algorithms you know, then a typed test of up to 5 of them checked on cube state. Proved cases start memorized (seeded FSRS cards), the rest as learning; the plan, rank gates and Road to <goal> use the profile until 12 real solves exist.

**View guide + bottom colour** — ✅ 3D Lab shows where to look (F2L: front-right slot; OLL/PLL: top layer) and the top/front/right colours for the chosen bottom colour, with a Reset view button (camera default 35°/30°/6). Bottom colour (white/yellow) is a Settings option that turns every case, lesson and algorithm view; scramble previews are turned after the scramble, like at the table.

**Review help** — ✅ New recall/execution cards start with a study step (algorithm, recognition note, animated demo). Any recall/execution review has Hint (next 3 moves, grade capped at Hard) and Show algorithm (animated demo; counts as a lapse so the card returns soon).

**Help for every set** — ✅ Onboarding, Algorithms browser and review help cover 2-look OLL/PLL, full PLL, full OLL and F2L. Pictures: top-down last-layer view for LL sets, flat cube net for F2L. Per-stage technique notes (`training-engine/help.ts`), hint ladder (technique note, then moves; 2 per step for F2L, 3 otherwise), recognition by algorithm (names shown small).

## Arrows and responsive layouts (2026-12-05)
- PLL (2-look and full) case pictures show swap arrows, computed from cube state (`engines/cube-engine/arrows.ts`, minimal final AUF). Two heads = swap, one head = 3-cycle.
- Three navigation layouts: phone (<768px: top bar, bottom tabs, More sheet), tablet/iPad (768-1279px: icon rail), desktop (>=1280px: sidebar). Pages reflow per breakpoint.

## Accounts (2026-12-05)
Sign up / sign in (email + password, reset), per-user sync of solves, sessions, algorithm progress, reviews, lessons, plans and profile. Local data moves into the account on first sign-in.

## Training follows your method, study first (2026-12-08)
- Onboarding's "how do you solve the first two layers" answer now drives Training, the coach and the known-algorithms step. Beginner's method: beginner's first-two-layers set (bottom corners, middle edges) + 2-look last layer; CFOP F2L, full PLL and full OLL only when added under More sets.
- New canonical set `lbl` (8 cases, stage `lbl`, goal `first-layer` / `f2l`), cube-state tested in tests/algorithms.test.ts.
- Study mode: 3D demo, move by move with each move in words, or animated; "I've studied it" puts a case into the quizzes. Nothing is quizzed before it is studied (onboarding claims count as studied).
