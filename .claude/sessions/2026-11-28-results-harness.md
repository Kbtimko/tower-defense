# 2026-11-28 — Results-screen harness checks (#56 a, b)

**Accomplished:**
- #160 (#55 a, b) merged.
- Backlog #56 (a, b) built on `fix/56-results-harness`.
- Spec: `docs/superpowers/specs/2026-11-28-results-harness-design.md`. Plan: `docs/superpowers/plans/2026-11-28-results-harness.md`.
- Commits:
  - 9d019ea: docs
  - d451abf: (b) `tallCompositionProblems`, now also run on the defeat
  - f40929e: (a) `motionOffFadeProblem`; the probe awaits `rs-fade`
  - 5f8934b: fix wave (the fade length is read on the open frame; the hang timer is cleared; two edge tests)
- **Live:**
  - The desktop1440 `--screens` run exits 0 with 40 of 40 layout entries clean, `defeat-composition` included.
  - 6x-throttle A/B: the old probe got 2 false failures in 10 rounds, the new one 0 in 10.
  - Three sabotages, each caught: a 450 ms fade, the chips pushed left, and the actions forced into column 2.
- Suite: 4341 tests in 272 files, exit 0.

**Decisions made:**
- The 5 s hang guard is not a timing bound. The proof is the fade's length, which is checked rather than timed.
- The chip-row centring is checked on victory too (spec 6.2 centres both rows). A row measured as null is now a failure rather than a pass.
- The final review found the fade length was read after the tap. By then the fade, which has `backwards` fill, had usually finished, so the length check rarely ran. It is now read on the open frame, which is always present.
- The Haiku implementer again wrote a Haiku trailer on Task 1, and I amended it. For Task 2 the brief said the line overrides other guidance, and it complied.

**Where we left off:**
- PR open into `visual/integration`.
- With the user: #67 badge occlusion, #82, 6.4/G5, G3/#30, #87.
- Next `[auto]`: #85, #71(a, g, h), #73(b, f), #79.
