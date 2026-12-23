# 2026-12-07 — Defeat frame

**Accomplished:** #92 merged (PR #169). Shipped #94 on `fix/94-defeat-frame` (PR into `visual/integration`):
- `_updateEnemies` breaks its pass after the leak that takes the last life, so no later enemy is melee-killed for gold.
- `update()` returns right after `_updateEnemies` when `over`, drawing the frame once through the new `_drawFrame(dtMs)`. Towers, projectiles, soldiers, hero, sentries, area effects, particles, the wave clear and the countdown no longer run behind the results.
- `_onDefeat` cancels the countdown, re-renders the wave button and disables it. A RETRY re-enables it.
- Live A/B on capture builds. Base: HUD 148 gold / 1 kill against results chips of 13 / 0, and a live "Send Wave 2 (+56g)" ring behind "THE LINE FELL". Head: the HUD matches the chips, the button is a disabled "Send Wave 2", and after RETRY it is an enabled "Send Wave 1".
- Suite: 4406 tests in 276 files.

**Decisions made:**
- Stop the frame rather than guard each payer, so systems added later are covered too.
- The defeat frame still draws, so the modes `_onDefeat` cancelled are drawn cleared.
- The button fix lives in `_onDefeat`.
- Old hand-built test scenes get a real `WaveCountdown` instead of a `?.` guard in game code.
- `_startWave` gets no `over` guard: the overlay blocks input and the button is disabled.

**Lessons:**
- The plan's first control test counted stub calls from ~60 setup frames; the Haiku implementer stopped correctly at red, and `mockClear` fixed it.
- The first head fixed the numbers, but the Opus final review found the countdown button frozen behind the results. My first probe missed it because its countdown hadn't started. Probe the state a player is actually in (a ring running when the base falls), not just the state the setup happens to produce.

**Where we left off:** PR open into `visual/integration`. Next ready `[auto]`: #93 (boss-frame pulse and toasts outlive the level). With the user: #67, #82, 6.4 publish (G5), G3 with the #30 playtest, #87.
