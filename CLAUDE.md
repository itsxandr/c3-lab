# c³ Lab — instructions for Claude Code

Personal CFOP speedcubing trainer (timer + algorithm memorization + accurate 3D lab + adaptive coach). Owner goal: full CFOP and a sub-20 3x3 PB.

## User profile
Intermediate, 40–60 s average, beginner at CFOP, MoYu 3x3 (no smart cube), desktop-first. Input is keyboard spacebar for now; Bluetooth smart timer / smart cube support is a later, optional add-on behind the timer input abstraction.

## Commands
- `pnpm dev` · `pnpm build` · `pnpm test` (Vitest) · `pnpm test:e2e` (Playwright, after build; `CHROME_PATH=/usr/bin/google-chrome` in cloud sessions) · `pnpm typecheck` · `pnpm lint`
- Deployed on Vercel (https://c3-lab.vercel.app), auto-deploys from `main`.
- Commits: author itsxandr, no Claude trailers / watermarks anywhere.

## Non-negotiables
- cubing.js is the single source of truth for cube state (`src/engines/cube-engine`). Never approximate cube logic visually.
- Every algorithm in `src/data/algorithms` must pass `tests/algorithms.test.ts` (preserves F2L, solves its case mod AUF, matches its expected structure). Status ladder: unverified → machine-validated → verified (human cross-check of name/recognition).
- Cross inserts and F2L inserts are separate datasets with separate tests. Never invent techniques by move count.
- Timer uses event timestamps (monotonic `performance.now` clock), not animation frames.
- Competition scrambles are random-state; training setups are labelled `case-setup`.
- Recognition, recall and execution are tracked as separate skills (one FSRS card each).
- Keep canonical algorithm data separate from user data (Dexie `userAlgorithms`, `reviewCards`).
- Don't build everything at once: one milestone at a time; plan → implement → test → docs → no regressions.

## Known gotcha
cubing.js's scramble search runs in a module worker that Next.js bundlers break in the browser. Scrambles are generated server-side in `src/app/api/scramble` (`serverExternalPackages: ["cubing"]`) and prefetched into a localStorage queue for offline use. `<twisty-player>` rendering in the browser works fine.

## Docs
ARCHITECTURE.md, DATABASE_SCHEMA.md, ROADMAP.md, TESTING.md, docs/specs/*.
