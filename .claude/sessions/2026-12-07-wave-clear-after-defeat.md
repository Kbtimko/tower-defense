# 2026-12-07 — no wave clear after the game is over (#92)

**Accomplished:**
- #168 (#91) merged. #92 `[auto]`: spec `docs/superpowers/specs/2026-12-04-wave-clear-after-defeat-design.md`, plan `docs/superpowers/plans/2026-12-04-wave-clear-after-defeat.md`. Task `8191605` (guard + new `GameScene.waveClear.test.js` with a control test); task review clean; Opus final review ready; fix wave `1062460` (defeat via `economy.loseLife()`); re-review below.
- Live same-frame probe in the real game loop: base pays +13 gold, holds the countdown and shows the beat behind the defeat screen; head does none of it.
- Matrix: pixel load flake (tap timeout under load 9.6) passed 18/18 twice on a quiet host.

**Decisions made:**
- Guard `_checkWaveComplete` only (approach 1); stopping the whole late frame is #94.
- `won` guarded too; `waveMgr.active` left true on a dead level.

**Where we left off:** PR open into `visual/integration`. Ready `[auto]`: #94, #93. With the user: #67, #82, 6.4 publish (G5), G3 desktop with the #30 playtest, #87 ESLint.
