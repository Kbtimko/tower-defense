# Cards over the abandon question: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task.

**Goal:** No info card is open while "Abandon level?" is showing.

**Spec:** `docs/superpowers/specs/2027-01-01-cards-over-question-design.md`

## Global Constraints
- Vanilla JS; no new files. Do not weaken or delete an existing assertion.
- Commit with explicit paths, never `git add -A`.

### Task 1: Close the cards in `_showConfirmExit`

**Files:** modify `src/scenes/GameScene.js` (`_showConfirmExit`, about line 580); test `src/scenes/GameScene.codex.test.js`, which has a scene with a real `InspectController` (see "dismisses the pinned inspector and hides the hover peek").

- [x] **Step 1: Write failing tests** in a new `describe('_showConfirmExit and the info cards')`:
  - a pinned enemy card, then `peekHit` on the same enemy: after `_showConfirmExit()`, `scene.inspector.pinned` is null, `#enemy-inspector` and `#inspect-peek` are `none`, `#game-msg` is `block`
  - a pinned hero card: `#hero-inspector` is `none` afterwards
  - a tower card (`peekTower`): `#tower-inspector` is `none` afterwards
  - `scene.inspector = null`: `#game-msg` is still `block`
  - `scene.over = true` with a pinned enemy card: the card stays `block` and `#game-msg` is not `block`
  - Assert each card is `block` before the call, so no test can pass on a card that never opened.
- [x] **Step 2: Run** `npx vitest run src/scenes/GameScene.codex.test.js`. Expected: the three "closed" tests fail, the two guards pass.
- [x] **Step 3: Implement** the two calls from the spec after `_closeRadial()`, with a one-line comment saying why.
- [x] **Step 4: Run** that file and every other test file that calls `_showConfirmExit` (`grep -rl _showConfirmExit src`). Expected: all pass.
- [x] **Step 5: Mutation check:** remove each call in turn, and the `?.`, and name the test that fails for each. Restore.
- [x] **Step 6: Commit** `fix(hud): close info cards when the abandon question opens (#129)`.
  Landed 4a74a6f; diff reviewed, no findings. The fake inspector in `GameScene.radial.test.js` also needed a `dismiss`. 5,014 tests, lint and builds 0, browser check clean in both engines, desktop 18/18, iPhone 19/19.
