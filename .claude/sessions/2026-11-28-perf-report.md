# 2026-11-28 — Perf report tidy-ups (#85, reporting half)

**Accomplished:**
- #161 (#56 a, b) merged. The user wrote "merged 159", but #159 had merged the day before; #161 is what was open.
- Built #85's reporting half on `chore/85-perf-report`.
- Spec: `docs/superpowers/specs/2026-11-28-perf-report-design.md`. Plan: `docs/superpowers/plans/2026-11-28-perf-report.md`.
- Commits:
  - fbdd450: docs
  - a6ac990: `dirtyPaths` / `treeLabel`, the `perfExitCode` gate error, and setup moved inside the `try`
  - d24ce31: fix wave (`noBuild`, `at`, an empty gate error counts, the comment wrapped)
- **Live A/B** (a Vite preview holding the gate's port):
  - base: exit 1, an unhandled "Port 4199 is already in use", and no report;
  - head: exit 2, with `gateError`, `dirty`, `noBuild` and `at` in the report.
- Suite: 4349 tests in 272 files, exit 0.

**Decisions made:**
- **Scope** is the triaged reporting half. The heavier scenario changes what the gate measures, so it stays in #85.
- **The whole tree counts as dirty**, not only build inputs. Noisy, but true.
- **Dirtiness never changes the exit code.**
- **The final review found `--no-build` misattribution:** the report named the current tree for numbers taken from a dist built earlier. `noBuild` now records that, and `at` dates the report.
- **Haiku trailer amended again** on a6ac990. The Haiku implementer also lost a full-suite run to vitest-worker fetch timeouts at load ~389; the suite was re-run.

**Where we left off:**
- PR open into `visual/integration`.
- With the user: #67, #82, 6.4/G5, G3/#30, #87.
- Next `[auto]`: #71(a, g, h), #73(b, f), #79.
- **Still owed:** a real GPU `npm run perf` on an idle host (load < 6), which never came this afternoon.
