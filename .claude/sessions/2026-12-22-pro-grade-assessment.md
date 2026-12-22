# 2026-12-22 — professional-grade assessment, tower targeting

**Accomplished:**
- **Assessment:** `docs/assessment-2026-12-22.md`. Well built, thin to play: plain enemies, no real boss, one path per map, no replay modes, no guided start.
- **Backlog:** #98-#114 added at the top in priority order; harness and lint items paused until A and B ship.
- **#98:** Vitest excludes `.claude/**`; a planted worktree test is listed on base and not on head.
- **#100:** First / Last / Strong / Close per tower, from the ring's west slot. Selection is shared by the game and the simulator.
- **Verification:** 4467 tests in 279 files, lint, build; `npm run balance` identical to base; real-browser check 18/18 on desktop and iPhone; matrix 71/71 on four devices.

**Decisions made:**
- **One ring item that cycles**, not a second menu. No confirm tap: it costs nothing.
- **The ring re-peeks after a touch tap:** the tap's own peek ends before the click, so it showed the old mode.
- **Not fixed:** pressing Space within about 0.4 s of tapping a button by touch also clicks it. Chromium does this on existing buttons too (`#speed-btn`), and phones have no Space key.
- **Playwright's browser** for the current lockfile was missing on this Mac; installed `chromium_headless_shell-1248` with `PLAYWRIGHT_SKIP_BROWSER_GC=1` so other projects' browsers stayed.

**Where we left off:** PR open into `visual/integration`. Next: direction from the user on #101, or #107 (CI). With the user: #99 release, #114 playtesters, #30/G3, #67, #82, G5.
