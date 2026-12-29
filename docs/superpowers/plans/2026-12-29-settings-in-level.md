# Settings During a Level Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A Settings button in the level's right rail that pauses the game and opens the existing Settings panel.

**Architecture:** `GameScene` owns the button and a `SettingsOverlay` instance, mirroring `_openCodex`. `SettingsOverlay.open` gains options to hide the Progress block and report closing. `UIScene`'s key handler ignores keys while the panel is open.

**Tech Stack:** Vanilla JS, Phaser 3, Vitest 2 + jsdom, Playwright (`scripts/capture.mjs`).

**Spec:** `docs/superpowers/specs/2026-12-29-settings-in-level-design.md`

## Global Constraints

- Button: id `open-settings-level`, label `🔧 Settings`, classes `ui-btn ui-btn--primary`, in `#rail-right` after `#wave-btn-wrap`. As wide as Send Wave (2 cells), one cell high. Tower and wave buttons do not move.
- `#settings-overlay` z-index is `31`.
- Closing resumes only if the scene was running when the panel opened and `_userPaused` is false.
- Every rail length is `calc(Npx * var(--hud-k))` or built from `var(--hud-cell)` (`src/ui/railCss.test.js`).
- Codex behaviour is not changed. World-map Settings behaves as before.
- Every new test must be shown to fail with its change reverted. Comments say why, not what.
- Stage explicit paths only. Conventional Commits, with the trailer given in the dispatch.

## Review Focus

- Closing twice (CLOSE, then shutdown): the callback runs once, and never from shutdown.
- Escape with a tower armed: closes the panel and leaves the tower armed.
- Opening while "Abandon level?" shows: the level stays paused after closing.
- World-map Settings opened after a level: the Progress block is visible again.
- Auto-pause (app hidden) while the panel is open: still paused after closing.

---

### Task 1: The button, the panel and the pause rules

**Files:**
- Modify: `index.html` (`#rail-right` markup, rail CSS near `#cancel-btn`, `#settings-overlay` z-index)
- Modify: `src/ui/SettingsOverlay.js`, `src/scenes/GameScene.js`, `src/scenes/UIScene.js`
- Test: `src/ui/SettingsOverlay.test.js`, `src/ui/kitRollout.test.js`, `src/scenes/UIScene.spaceKey.test.js`
- Create: `src/scenes/GameScene.settings.test.js` (follow `GameScene.codex.test.js`: real scene methods, real overlay)

**Interfaces:**
- Produces:
  - `SettingsOverlay.open({ inLevel = false, onClose = null } = {})`: `inLevel` sets `hidden` on `#save-tools` (cleared when false) and skips `SaveTools.open()`.
  - `SettingsOverlay.close({ notify = true } = {})`: runs `onClose` at most once; not at all when `notify` is false.
  - `SettingsOverlay.isOpen` (getter, boolean).
  - `GameScene._openSettings()`, `GameScene._settingsOverlay`.

- [x] **Step 0: Worktree, `npm ci` and branch are ready.**
- [x] **Step 1: Write failing `SettingsOverlay` tests**
  - `open({ inLevel: true })` → `#save-tools.hidden === true`; close, then `open()` → `false`.
  - `onClose` is called once by each of CLOSE, Escape and a backdrop press; a second `close()` does not call it again.
  - `close({ notify: false })` does not call `onClose`, and a later `open()`/`close()` does not call the old one.
  - `isOpen` is false, true, false across open and close.
- [x] **Step 2: Write failing `GameScene.settings` tests**
  - Running: `_openSettings()` pauses once; CLOSE resumes once.
  - `_userPaused` with the scene paused: no second `pause`, no `resume` on close.
  - Scene paused by something else (`isPaused()` true, `_userPaused` false): no `resume` on close.
  - Running, open, then `_onPauseToggle()` (what auto-pause calls), close: no `resume`.
  - `over` or `won`: panel stays closed, no `pause`.
  - Called twice: one `pause`, and one `resume` on close.
  - Calls `_closeRadial()` before opening.
  - Moving `#mute-all` to checked calls `setMuted(true)` on the registry's `audio`.
  - `shutdown()` with the panel open: panel hidden, `resume` not called, `_settingsOverlay` null, button node replaced.
- [x] **Step 3: Write failing key tests in `UIScene.spaceKey.test.js`**
  - With `#settings-overlay` at `display: flex`, keydown of Space, `q`, `w`, `e` and Escape emits nothing on `game.events`; with it at `none`, Space emits `ui:pause-toggle`.
- [x] **Step 4: Write failing markup tests** (`kitRollout.test.js`, or beside the closest existing `index.html` test)
  - `#open-settings-level` wears exactly `ui-btn ui-btn--primary` and is inside `#rail-right`.
  - The z-index of `#settings-overlay` parsed from `index.html` is greater than that of `#paused-overlay`.
- [x] **Step 5: Run the four files.** Run: `npx vitest run src/ui/SettingsOverlay.test.js src/scenes/GameScene.settings.test.js src/scenes/UIScene.spaceKey.test.js src/ui/kitRollout.test.js`. Expected: every new test fails for the missing behaviour, not a setup error.
- [x] **Step 6: Implement**
  - `SettingsOverlay` as in Interfaces.
  - `GameScene._openSettings()` beside `_openCodex`: return if `over`, `won` or already open; close the radial; remember `isPaused()`; pause if running; open with `{ inLevel: true, onClose }`. Bind it in `_bindDOMEvents`, add the id to the shutdown clone list, and call `close({ notify: false })` then null it in `shutdown()`.
  - `UIScene._onKeyDown`: return early while `#settings-overlay` is displayed. Before the Space branch, so Space still works CLOSE natively.
  - Markup and CSS. Position the button absolutely (`left: 0; bottom: calc(28px * var(--hud-k))`), because the rail centres its flow content and another row would shift the towers.
  - If `src/ui/fitLabels.js` lists rail buttons by id, add this one.
- [x] **Step 7: Run the same four files, then `npm run lint`.** Expected: all pass, exit 0.
- [x] **Step 8: Mutation check.** Revert each piece in turn (z-index, key guard, pause memory, `notify: false`, `hidden` reset) and record which named test fails.
- [x] **Step 9: Commit** `feat(settings): open Settings during a level (#126)`
  Landed b15e86e. Reviews added three things the plan missed: the inspector closes first (d78d2d2), focus moves into the panel (f23a641), Tab and a held Escape stay inside it (e5a9963).

### Task 2: Device flow covers the panel

**Files:**
- Modify: `src/systems/deviceFlow.js` (`FLOW_STEPS`), `scripts/capture.mjs`
- Test: `src/systems/deviceFlow.test.js`

**Interfaces:**
- Consumes: `#open-settings-level`, `#settings-overlay`, `#settings-close`, `#mute-all`, `#save-tools` from Task 1.
- Produces: flow step `{ n: 19, id: 'level-settings', touchOnly: false }`.

- [x] **Step 1: Write the failing test**: the last flow step is `level-settings` with `n` 19, and `stepsFor` keeps it for touch and mouse. Update existing step-count assertions only where they pin the old end.
- [x] **Step 2: Run** `npx vitest run src/systems/deviceFlow.test.js`. Expected: the new test fails.
- [x] **Step 3: Implement**
  - Add `#open-settings-level` to `IN_GAME_TARGETS`.
  - The step runs with the level paused by step 18. Tap the button and assert: panel visible; `#save-tools` hidden; the panel's computed z-index is above `#paused-overlay`'s. Audit the Settings targets without `.save-tools button`, held to the same 44 px touch rule as the world-map panel (`OVERLAY_AUDITS`). Shoot `19-level-settings.png` while open.
  - Then tap CLOSE and assert the panel is hidden and `#paused-overlay` still has `shown`.
- [x] **Step 4: Run** the test file and `npm run lint`. Expected: pass, exit 0.
- [x] **Step 5: Run the flow** on desktop and iphone with the repo's existing capture command. Expected: desktop 18/18, iphone 19/19, no layout problems.
- [x] **Step 6: Commit** `test(flow): open Settings in the device flow (#126)`
  Landed 1b8a1d8. Desktop 18/18, iphone 19/19.

### After the tasks (controller)

Full suite, production build, browser check of every row in the spec's case table on desktop and iPhone, the Codex check and its backlog item, whole-branch review, notes and journal, PR.
