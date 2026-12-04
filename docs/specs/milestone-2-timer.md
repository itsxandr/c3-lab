# Spec: Milestone 2 — Professional timer & sessions

Status: draft. Input device for now: **keyboard spacebar**. Bluetooth smart timers (e.g. GAN Smart Timer) and smart cubes come later; the timer engine already takes abstract `press / release` inputs so a Bluetooth adapter can feed the same events without changes.

## Already in v0.1
Pure timer state machine (`src/engines/timer-engine`), hold-to-ready (300 ms, red → green), optional 15 s inspection with WCA +2 / DNF thresholds, monotonic timing via event timestamps, random-state scrambles (server-generated with an offline queue), solve storage in IndexedDB, +2 / DNF toggles, Single PB, Ao5, Ao12, recent list, CSV export function.

## Scope for Milestone 2
### Timing & input
- Spacebar: hold → red, held ≥ hold time → green, release starts; any key stops (configurable to space-only).
- Touch / click support on a big pad for laptops with touchscreens.
- Inspection: 15 s countdown, audible/visual alerts at 8 s and 12 s (WCA-style), auto +2 at 15–17 s, DNF past 17 s.
- Settings: inspection on/off, hold time (0–1000 ms), timer precision (0.01 / 0.001), hide time while solving, stop key behaviour.
- Fullscreen / minimal-distraction mode (`F`), adjustable timer font size.
- Input abstraction: `TimerInputSource` interface with `KeyboardSource` now; `BluetoothTimerSource` stub reserved (not built).

### Scrambles
- Scramble queue already prefetches 25. Add: previous / next scramble, copy scramble, scramble image (2D net via cubing.js) beside the scramble text.
- Training scramble modes (labelled, not random-state): PLL-only, OLL-only, last-slot, cross-only, using case setups from the algorithm data.

### Sessions
- Multiple named sessions; switch, rename, delete (with confirm), move solves between sessions.
- Per-session stats; global stats across sessions.

### Statistics
- Current & best: single, mo3, Ao5, Ao12, Ao50, Ao100, Ao1000 (WCA trimming, DNF rules already implemented).
- Session mean, std dev, solve count, DNF rate.
- Graph: solve times + Ao5/Ao12 lines (Recharts), with sub-20 / sub-30 reference lines.
- Histogram of times (1 s buckets).
- PB events: highlight and log a new PB (single / Ao5 / Ao12) and fire an achievement hook.

### Solve details
- Click a solve → modal: time, penalty, scramble (+ 3D replay of scramble state), comment, delete, copy.
- Optional manual splits: press space at each stage end (cross / F2L / OLL / PLL) in "split mode", stored in `solves.splits`.

### Import / export
- Export: CSV and JSON (all sessions or one).
- Import: JSON from c³ Lab; csTimer export (`.txt` JSON) mapping sessions, times, penalties, scrambles. Show a preview and count before importing.

### Keyboard shortcuts (configurable)
Space start/stop · Esc cancel · R new scramble · Ctrl+Z delete last solve (with undo toast) · Alt+1/2/3 OK/+2/DNF on last solve · F fullscreen.

## Data changes
`solves` gets `splits`, `comment` (already present), `inputDevice` (`keyboard` now; `smart-timer` / `smart-cube` reserved). Sessions table gains `settings` override (inspection etc.).

## Tests
- Engine: split mode, precision, hold time edge cases, stop-key modes.
- Stats: mo3, Ao50/100/1000, mean/sd, PB detection, csTimer import fixtures.
- Playwright: full keyboard solve flow, penalty toggles, session switching, refresh persistence, offline solve with the queue.

## Acceptance
Solve 50 times by keyboard with no missed or double starts; stats match a hand-calculated fixture; data survives refresh and works offline; csTimer import round-trips times and penalties.
