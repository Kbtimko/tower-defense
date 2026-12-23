# 2026-11-29 — Art pipeline v2 minors (#71 a, g, h)

**Accomplished:**
- #162 (#85, reporting half) merged.
- Built #71 (a, g, h) on `chore/71-pipeline-minors`.
- Spec: `docs/superpowers/specs/2026-11-29-art-pipeline-minors-design.md`. Plan: `docs/superpowers/plans/2026-11-29-art-pipeline-minors.md`.
- Commits:
  - fe5574c: docs
  - 9a0e2d2: (a) `readJson` + `jobArgProblems`
  - cfc3411: (h) the Python suite in vitest
  - 398bdfd: fix wave (110 s spawn timeout, both READMEs name the Python prerequisite, two assertions)
- **Live:** the six baseline commands now print a named-file or named-flag error and exit 1, with no cache created. The valid control run still exits 0. A forced Python hang is killed (`ETIMEDOUT`).
- Suite: 4362 tests in 275 files, exit 0.

**Decisions made:**
- **(g) closed as already done** (`4f6f915`).
- **`npm test` now hard-depends on `python3` with Pillow and numpy.** A missing interpreter fails; it never skips. The final review found that `art:apply` runs `npm test`, so applying now needs Python too. Both READMEs say so.
- **`applyExec`'s two reads stay unguarded**, as ruled in the spec.
- **Out of scope:** a job or reroll file that parses to `null` still gives a pathless TypeError, and `--job ""` passes the value check. Both are logged in #71.
- **Trailers:** Haiku wrote its own model's line on cfc3411, and I amended it. The other three implementer commits used the Opus line.

**Where we left off:**
- PR open into `visual/integration`.
- With the user: #67, #82, 6.4/G5, G3/#30, #87.
- Next `[auto]`: #73(b, f), #79.
- Still owed from #85: a real GPU `npm run perf` on an idle host.
