# Story Banner Shutdown Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Leaving a level (Abandon or RETRY) hides a story banner that was up.

**Architecture:** `GameScene.shutdown()` calls `this.storyMgr?.hideBanner()`. The test uses the existing live-scene harness (`gameSceneHarness.js`), which runs the real `init`/`create`/`shutdown` against the shipped `index.html` markup.

**Tech Stack:** Vanilla ES modules, Phaser 3 (mocked), Vitest 2 + jsdom.

**Spec:** `docs/superpowers/specs/2026-12-04-story-banner-shutdown-design.md`

## Global Constraints

- Only `src/scenes/GameScene.js` (one call plus one comment in `shutdown()`) and `src/scenes/GameScene.shutdown.test.js` change.
- The call goes immediately before the `// Remove all DOM listeners without tracking refs` clone loop.
- Commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

- **A shutdown before `create`** (no `storyMgr`) must not throw: the `?.` guard. It is checked by review, not a test: `shutdown()` before `create` fails earlier on unrelated state, so a test of it would be vacuous.
- **RETRY:** the new level must not inherit the banner (the restart path test).

---

### Task 1: hide the story banner on shutdown

**Files:**
- Modify: `src/scenes/GameScene.js` (`shutdown()`, before the clone loop at about line 710)
- Test: `src/scenes/GameScene.shutdown.test.js`

- [ ] **Step 1: Write the failing tests.** Append them to `GameScene.shutdown.test.js`. `loadShippedDOM`, `liveScene` and `startLevel` are already imported, and the file's `vi.mock`s already cover Phaser, Hero, Enemy and AmbientBackgroundLayer.

```js
describe('GameScene.shutdown story banner (#91)', () => {
  beforeEach(() => {
    localStorage.clear();
    loadShippedDOM();
  });
  const banner = () => document.getElementById('story-banner');
  const showHeldBanner = (scene) => {
    scene._countdown.hold();
    scene._showDueBanners(scene.storyMgr.getDuePanels('outpost_sigma', 10, new Set()));
  };

  it('leaving the level with a banner up hides it and makes it inert', () => {
    const scene = liveScene();
    startLevel(scene, { mapId: 0, heroId: 'rael' });
    showHeldBanner(scene);
    expect(banner().classList.contains('visible')).toBe(true);
    scene.events.emit('shutdown');
    expect(banner().classList.contains('visible')).toBe(false);
    expect(banner().hasAttribute('inert')).toBe(true);
  });

  it('a RETRY with a banner up starts the new level with no banner', () => {
    const scene = liveScene();
    startLevel(scene, { mapId: 0, heroId: 'rael' });
    showHeldBanner(scene);
    scene._retry();
    expect(scene.scene.restart).toHaveBeenCalledTimes(1);
    expect(banner().classList.contains('visible')).toBe(false);
  });

});
```

- [ ] **Step 2: Run them to verify they fail.**
Run: `npx vitest run src/scenes/GameScene.shutdown.test.js`
Expected: FAIL. Both tests fail because the banner is still `.visible`.

- [ ] **Step 3: Implement.** In `shutdown()`, immediately before the clone-loop comment, add:
```js
    // #story-banner sits outside #hud-layer, so hiding the HUD leaves a held banner
    // up over the world map (or the retried level); hiding it also clears its dismiss.
    this.storyMgr?.hideBanner();
```

- [ ] **Step 4: Run them to verify they pass.**
Run: `npx vitest run src/scenes/GameScene.shutdown.test.js`
Expected: PASS.

- [ ] **Step 5: Mutation check.** Delete the `hideBanner` line, re-run, and paste both failures. Restore it.

- [ ] **Step 6: Run the full suite.** Run `npm test > /private/tmp/claude-501/-Users-keithtimko-projects-tower-defense/8a95f03b-58d2-452c-b9a7-6b7e063ddf52/scratchpad/t91-task1.log 2>&1; echo EXIT $?`. Expected: `EXIT 0`. Report the test and file counts.

- [ ] **Step 7: Commit** (the controller commits).
```bash
git add src/scenes/GameScene.js src/scenes/GameScene.shutdown.test.js
git commit -m "fix(story): hide a held story banner when the level shuts down (#91)"
```
