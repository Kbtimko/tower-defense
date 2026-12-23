# Overlays Outlive Level Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Leaving a level (Abandon or RETRY) clears the wave banner, the boss warning and its edge pulse, and any toast.

**Architecture:** A new `WaveBanner.hide()`; `GameScene.shutdown()` calls it and removes `#game .game-toast` nodes, next to the #91 story-banner call.

**Tech Stack:** Vanilla ES modules, Phaser 3 (mocked), Vitest 2 + jsdom.

**Spec:** `docs/superpowers/specs/2026-12-07-overlays-outlive-level-design.md`

## Global Constraints

- Source changes: `src/ui/WaveBanner.js` (`hide()` plus the class comment) and `src/scenes/GameScene.js` (`shutdown()` only). Tests: `src/ui/WaveBanner.test.js` and `src/scenes/GameScene.shutdown.test.js`.
- Commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

- **The shutdown tests need a control:** each one asserts the overlay is up before `shutdown`, so they cannot pass because nothing was ever shown.
- **A RETRY:** the restarted level must not inherit either overlay.

---

### Task 1: clear the wave banner and toasts on shutdown

**Files:**
- Modify: `src/ui/WaveBanner.js`
- Modify: `src/scenes/GameScene.js` (`shutdown()`, at the `this.storyMgr?.hideBanner();` call, about line 711)
- Test: `src/ui/WaveBanner.test.js`, `src/scenes/GameScene.shutdown.test.js`

- [ ] **Step 1: Write the failing tests.**

(a) In `src/ui/WaveBanner.test.js`, inside the existing `describe('WaveBanner', …)` block (before its closing `});`), add:

```js
  it('hide clears the wave line, the boss line and the edge pulse', () => {
    const b = new WaveBanner();
    b.show({ waveNum: 5, waveCount: 10, bossType: BOSS_WARNING.types[0] });
    b.hide();
    for (const id of ['wave-banner', 'wave-banner-boss', 'boss-frame']) {
      expect($(id).classList.contains('show')).toBe(false);
    }
  });

  it('hide is a no-op when the DOM is absent', () => {
    document.body.innerHTML = '';
    expect(() => new WaveBanner().hide()).not.toThrow();
  });
```

(b) Append to the end of `src/scenes/GameScene.shutdown.test.js` (`loadShippedDOM`, `liveScene`, `startLevel`, `describe`, `it`, `expect`, `beforeEach` are already imported; the file's mocks cover Phaser, Hero, Enemy and AmbientBackgroundLayer):

```js
describe('GameScene.shutdown wave banner and toasts (#93)', () => {
  beforeEach(() => {
    localStorage.clear();
    loadShippedDOM();
  });
  const frameUp = () => document.getElementById('boss-frame').classList.contains('show');
  const toasts = () => document.querySelectorAll('#game .game-toast').length;
  const showBossAndToast = (scene) => {
    scene._waveBanner.show({ waveNum: 5, waveCount: 10, bossType: 'titan' });
    scene._toast('Not enough gold!');
  };

  it('leaving the level clears the boss pulse, both banner lines and the toast', () => {
    const scene = liveScene();
    startLevel(scene, { mapId: 0, heroId: 'rael' });
    showBossAndToast(scene);
    expect(frameUp()).toBe(true);
    expect(toasts()).toBe(1);
    scene.events.emit('shutdown');
    expect(frameUp()).toBe(false);
    expect(document.getElementById('wave-banner').classList.contains('show')).toBe(false);
    expect(document.getElementById('wave-banner-boss').classList.contains('show')).toBe(false);
    expect(toasts()).toBe(0);
  });

  it('a RETRY starts the new level with neither', () => {
    const scene = liveScene();
    startLevel(scene, { mapId: 0, heroId: 'rael' });
    showBossAndToast(scene);
    scene._retry();
    expect(scene.scene.restart).toHaveBeenCalledTimes(1);
    expect(frameUp()).toBe(false);
    expect(toasts()).toBe(0);
  });
});
```

- [ ] **Step 2: Run them to verify they fail.**
Run: `npx vitest run src/ui/WaveBanner.test.js src/scenes/GameScene.shutdown.test.js`
Expected: the two `hide` tests fail (`b.hide is not a function`); both #93 shutdown tests fail at `expect(frameUp()).toBe(false)`. Their first assertions (`frameUp()` true, `toasts()` 1) pass. If a control assertion fails, stop and report.

- [ ] **Step 3: Implement.**
- (a) In `WaveBanner`, add after `show()`:
```js
  // The elements live outside #hud-layer, so hiding the HUD does not end them:
  // shutdown calls this so a pulse never plays over MapSelect or a retried level.
  hide() {
    this._banner?.classList.remove('show');
    this._boss?.classList.remove('show');
    this._frame?.classList.remove('show');
  }
```
and in the class comment change `so there are no timers to clean up and` to `so there are no timers to clean up (shutdown calls hide()) and`.
- (b) In `GameScene.shutdown()`, directly after `this.storyMgr?.hideBanner();`, add:
```js
    // Also outside #hud-layer: a boss pulse (z 7) or a toast (z 30) would play on
    // over MapSelect or the retried level. A toast's pending timer then removes a
    // detached node, which is harmless.
    this._waveBanner?.hide();
    document.querySelectorAll('#game .game-toast').forEach(el => el.remove());
```
Leave `this._waveBanner = null;` further down as it is.

- [ ] **Step 4: Run them to verify they pass.**
Run: `npx vitest run src/ui/WaveBanner.test.js src/scenes/GameScene.shutdown.test.js`
Expected: PASS.

- [ ] **Step 5: Mutation checks.** Paste each failure into the report, then restore and confirm with `git diff`.
- (i) Delete the `this._waveBanner?.hide();` line. Expected: both #93 shutdown tests fail on `frameUp()`.
- (ii) Delete the `.game-toast` removal line. Expected: both #93 shutdown tests fail on `toasts()` (1, expected 0).
- (iii) In `hide()`, delete the `this._frame?.classList.remove('show');` line. Expected: the `hide clears …` test fails.

- [ ] **Step 6: Run the full suite.** Run `npm test > /private/tmp/claude-501/-Users-keithtimko-projects-tower-defense/8a95f03b-58d2-452c-b9a7-6b7e063ddf52/scratchpad/t93-task1.log 2>&1; echo EXIT $?`. Expected: `EXIT 0`. Report the test and file counts.

- [ ] **Step 7: Commit** (the controller commits).
```bash
git add src/ui/WaveBanner.js src/ui/WaveBanner.test.js src/scenes/GameScene.js src/scenes/GameScene.shutdown.test.js
git commit -m "fix(ui): the wave banner, boss pulse and toasts end with the level (#93)"
```
