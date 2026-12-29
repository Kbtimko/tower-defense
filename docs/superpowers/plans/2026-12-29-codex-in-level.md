# The Codex during a level — implementation plan (#127)

> **For agentic workers:** use superpowers:subagent-driven-development. Steps use checkbox syntax.

**Goal:** the Codex opened in a level never resumes the game by accident and is never drawn under PAUSED.

**Spec:** `docs/superpowers/specs/2026-12-29-codex-in-level-design.md`

**Architecture:** copy the in-level behaviour of `SettingsOverlay` and `GameScene._openSettings` (#126) to the Codex.

## Global Constraints

- Vanilla JS, no new dependencies. Comments explain why, not what. Match the surrounding style.
- Do not change the Codex on the world map (`MapSelectScene`), its content, or `SettingsOverlay`.
- Every new test must fail with its part of the fix reverted.
- Stage explicit paths only.

## Review Focus

- Auto-pause while the Codex is open: closing must leave the level paused.
- A held Escape that closes the Codex must not disarm a tower.
- `inert` must never survive a level exit.

### Task 1: The Codex behaves like Settings in a level

**Files:**
- Modify: `index.html` (`#codex-overlay`, `#codex-overlay-inner`), `src/ui/CodexOverlay.js`, `src/scenes/GameScene.js` (`_openCodex`, `_onPauseToggle`, `shutdown`), `src/scenes/UIScene.js` (`_onKeyDown`)
- Test: `src/ui/CodexOverlay.test.js`, `src/scenes/GameScene.codex.test.js`, `src/scenes/GameScene.pause.test.js`, `src/scenes/UIScene.spaceKey.test.js`, `src/ui/kitRollout.test.js`

**Interfaces:**
- `CodexOverlay.open(catalog, { initialTab, initialEntry, inLevel = false, onClose })`, `close({ notify = true } = {})`, `get isOpen()`.

- [x] **Step 1: Write the failing tests.** Model them on the #126 tests for Settings in the same directories; use `loadShippedDOM` / `liveScene` / `startLevel` from `gameSceneHarness.js` where the shipped markup matters.
  - `CodexOverlay`: `inLevel` makes `#hud-layer` inert and focuses `#codex-overlay-inner`; both undone/ended by the close button, Escape and backdrop; without `inLevel` focus and `#hud-layer` are untouched; `close({ notify: false })` does not call `onClose`, then or on a later open and close; `isOpen` follows open and close; `#hud-layer` does not contain `#codex-overlay`.
  - `GameScene` Codex: under "Abandon level?" opening does not pause again and closing does not resume; paused by the player, the same; auto-pause while open, closing does not resume; a second press while open pauses once and one close resumes once (with `isPaused` stubbed to false); the radial is closed first; the pinned inspector and hover peek are gone; works with `inspector` null; nothing when `over` or `won`; `shutdown()` with it open calls no `resume` and leaves `#hud-layer` not inert.
  - `GameScene` pause: with "Abandon level?" up, `_onPauseToggle` twice never calls `resume`, ends with `_userPaused` false and PAUSED hidden, and the Cancel button then calls `resume` once. Toggled once, Cancel does not resume.
  - `UIScene`: with `#codex-overlay` open, Space, Q, W, E and Escape emit nothing and Space is not `defaultPrevented`; hidden, Space emits `ui:pause-toggle`; Escape and then a held (repeat) Escape on a real `CodexOverlay` emit nothing, a fresh Escape emits `ui:cancel`.
  - `kitRollout`: `#codex-overlay` z-index is above `#paused-overlay`, next to the existing Settings check.
- [x] **Step 2: Run them and confirm they fail for the expected reason.** `npx vitest run src/ui/CodexOverlay.test.js src/scenes/GameScene.codex.test.js src/scenes/GameScene.pause.test.js src/scenes/UIScene.spaceKey.test.js src/ui/kitRollout.test.js`
- [x] **Step 3: Implement as the spec's Design section says.** `#codex-overlay` z-index 31; `#codex-overlay-inner` gets `tabindex="-1"` and `outline: none`. In `_onPauseToggle` skip only the `resume()` call while `#game-msg` is displayed (`style.display === 'block'`). In `shutdown` use `close({ notify: false })`. Existing tests that stub `_codexOverlay` or lack `isPaused` may need their stubs completed; do not weaken an assertion.
- [x] **Step 4: Run the same command, then `npm run lint`.** All pass, lint exit 0.
- [x] **Step 5: Mutation check.** Revert each part on its own (z-index, inert, focus, notify, wasRunning, second-press guard, inspector, radial, key guard, pause-toggle guard) and record the test that fails for each.
- [x] **Step 6: Commit** `fix(codex): keep the level paused behind the Codex (#127)`.
  Landed 04e5dd5. Review found Tab could still reach the "Abandon level?" buttons, and that dragging out of the panel closed it; both fixed in dbc3363.

### Task 2: Live proof (controller)

- [x] **Step 1:** Real browser, old and new build, Chromium and WebKit: each fault in the spec's table is seen on the old build and gone on the new one; the world-map Codex still opens and closes.
- [x] **Step 2:** Full suite, lint, production build, device flow on desktop and iPhone.
  Old build failed 8 checks on Chromium and 5 on WebKit; the final one passes all. 5,003 tests, lint 0, build 0, desktop 18/18, iPhone 19/19.
