# 2026-11-30 — capture harness on the GPU (#79)

**Accomplished:**
- #164 (#73 b, f) merged. Picked #79 `[auto]`: spec `docs/superpowers/specs/2026-11-30-gpu-harness-design.md`, plan `docs/superpowers/plans/2026-11-30-gpu-harness.md`.
- SDD: Task 1 (`9030548`, launch/warning/probe helpers in `captureCore.mjs`), Task 2 (`d6f2ce4`, wiring in `capture.mjs`, `perf.mjs`, `release-media.mjs`). Both task reviews clean. Opus final review: ready, one Minor (wrong "Playwright may mutate" comment).
- Live run on Metal found a real harness race: `results-retry` failed 3/3 because the Send Wave tap landed ~114 ms after RETRY, inside the 250 ms gesture tail. Fix wave: `d887f48` (freeze `GPU_ARGS`, fix comment), `f76aa6a` (wait out the tail). Scoped re-review clean.
- Live on head (load-gated): iphone and desktop1440 `--screens` exit 0; matrix 17/18/18/18 PASS; `--software-gl` → SwiftShader, no warning.
- Owed perf run partly done: maps 0-3 and map 4 desktop pass at ~60 fps on a free GPU; earlier failures were another project's Draw Things job on the GPU.

**Decisions made:**
- Fallback to SwiftShader warns, never fails (the harness checks layout/flow, not frame rate).
- Fix the harness, not the game: the gesture tail swallowing a 114 ms second tap is the intended double-tap guard.
- `returnToMap`'s story-skip tap left without an explicit tail wait (passed on GPU); same one-line fix if it flakes.
- Auto mode refused the Task 1 implementer's commit; the user approved the controller committing, and Task 2/fix-wave commits were made by the controller.

**Where we left off:** PR open into `visual/integration`. New backlog #90 (perf gate GPU-contention check). Perf maps 4 (phone)-9 still owed on a quiet host. With the user: #67, #82, 6.4 publish (G5), G3 desktop with the #30 playtest, #87 ESLint.
