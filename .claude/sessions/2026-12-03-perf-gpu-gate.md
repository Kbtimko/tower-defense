# 2026-12-03 — perf gate sees GPU contention (#90)

**Accomplished:**
- #165 (#79) merged. Picked #90 `[auto]`: spec `docs/superpowers/specs/2026-12-03-perf-gpu-gate-design.md`, plan `docs/superpowers/plans/2026-12-03-perf-gpu-gate.md`.
- SDD: Task 1 `87a53d9` (budget + pure helpers), Task 2 `d2e3832` (before/after sampling in `perf.mjs`); both task reviews clean. Opus final review: ready; fix wave `01fd374` (warn once when the counter is unreadable on macOS); scoped re-review clean.
- Live with a heavy-shader second Metal Chromium as the contending process: base exit 1 (false FAIL); head clean 0, before 2, mid-run 2 (a contaminated PASS caught), stub-`ioreg` one warning + exit 0.

**Decisions made:**
- Bracket each run (median of 5 readings) over per-process GPU accounting (brittle ioreg dump) or a Draw Things check (host-specific).
- 50% threshold; contention after a run invalidates that run; an unreadable counter never blocks but warns once on macOS; abort like the load check rather than wait for quiet.
- Controller made the commits (auto mode had refused subagent commits on #79).

**Where we left off:** PR open into `visual/integration`. Perf maps 4 (phone)-9 still owed on a quiet host. No `[auto]` items left in the triage list. With the user: #67, #82, 6.4 publish (G5), G3 desktop with the #30 playtest, #87 ESLint.
