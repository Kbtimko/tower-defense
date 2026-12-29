# PAUSED covers "Abandon level?" — implementation plan (#128)

> **For agentic workers:** use superpowers:subagent-driven-development. Steps use checkbox syntax.

**Goal:** the "Abandon level?" question is readable and safe when the level is also paused.

**Spec:** `docs/superpowers/specs/2026-12-29-paused-over-question-design.md`

## Global Constraints

- No new dependencies. Comments explain why, not what. Every new test must fail with its part of the fix reverted. Stage explicit paths only.

### Task 1: The question sits above PAUSED and behind the panels

**Files:**
- Modify: `index.html` (`#game-msg`), `src/ui/SettingsOverlay.js`, `src/scenes/GameScene.js` (`_showConfirmExit`)
- Test: `src/ui/kitRollout.test.js`, `src/ui/SettingsOverlay.test.js`, `src/scenes/GameScene.settings.test.js`, `src/scenes/GameScene.exit.test.js`

- [x] **Step 1: Write the failing tests.**
  - `kitRollout`: `#game-msg` z-index is above `#paused-overlay` and not above `#settings-overlay` or `#codex-overlay`; in the shipped markup both panels follow `#game-msg` in the same parent; `#game-msg` has `min-width: 340px`.
  - `SettingsOverlay`: opened `inLevel`, `#hud-layer` and `#game-msg` are inert, and neither is after the close button, Escape and backdrop; a world-map open leaves both alone.
  - `GameScene.settings`: `shutdown()` with Settings open leaves `#game-msg` not inert.
  - `GameScene.exit`: `_showConfirmExit` on a paused scene shows the question without calling `pause`; on a running one it calls `pause` once.
- [x] **Step 2: Run them, confirm they fail for the expected reason.** `npx vitest run src/ui/kitRollout.test.js src/ui/SettingsOverlay.test.js src/scenes/GameScene.settings.test.js src/scenes/GameScene.exit.test.js src/scenes/GameScene.pause.test.js`
- [x] **Step 3: Implement.** z-index 31 and `min-width: 340px` with a comment saying why; the two ids in `SettingsOverlay` as `CodexOverlay` does it; `if (!this.scene.isPaused()) this.scene.pause();`. Complete stubs that lack `isPaused`; weaken no assertion.
- [x] **Step 4: Run the same command and `npm run lint`.** All pass, exit 0.
- [x] **Step 5: Mutation check** each part on its own and name the failing test.
- [x] **Step 6: Commit** `fix(hud): show the abandon question above PAUSED (#128)`.
  Landed e0d0226. Review: approved, no Critical or Important findings.

### Task 2: Live proof (controller)

- [x] **Step 1:** Browser script on the old and new build, Chromium and WebKit.
- [x] **Step 2:** Full suite, lint, production build, device flow on desktop and iPhone.
  Final build passes every browser check; the old one failed on both browsers. 5,009 tests, lint 0, build 0, desktop 18/18, iPhone 19/19.
