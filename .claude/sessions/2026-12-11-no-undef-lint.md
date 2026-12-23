# 2026-12-11 — no-undef lint over scripts/

**Accomplished:** #95 merged (PR #172). The backlog had no ready `[auto]` items left; the user approved #87 ("87 go"). Shipped #87 on `chore/87-no-undef-lint`: ESLint 10.16.0 with only `no-undef` over `scripts/`, an `npm run lint` script, and `scripts/lint.test.js`, which runs the ESLint API so `npm test` enforces it. The pre-fix #86 file fails with `'info' is not defined`. Suite: 4417 tests in 277 files. The production build is byte-identical to base.

**Decisions made:** The trial run found 214 hits, all browser globals inside `page.evaluate` callbacks and no real bugs, so the seven page globals are declared by name rather than all of `globals.browser`. Lint runs through the suite because there is no CI. Pinned 10.16.0 over the one-day-old 10.17.0. `globals.node` already lists `localStorage`, so the plan's test 4 became `status` + `alert`. `src/` is follow-up #96.

**Where we left off:** PR open into `visual/integration`. After it merges, every checkout needs `npm install`. Next ready `[auto]`: #96. With the user: #67 (a or b), #82, 6.4 publish (G5), G3 with the #30 playtest.
