# Wave Clear After Defeat Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A wave that clears on the frame the game is lost pays no bonus and shows no story banner.

**Architecture:** One guard at the top of `GameScene._checkWaveComplete()`. The tests are in a new file using the live-scene harness (`gameSceneHarness.js`).

**Tech Stack:** Vanilla ES modules, Phaser 3 (mocked), Vitest 2 + jsdom.

**Spec:** `docs/superpowers/specs/2026-12-04-wave-clear-after-defeat-design.md`

## Global Constraints

- Only `src/scenes/GameScene.js` (the guard plus a one-line comment) changes in source. The tests go in the new `src/scenes/GameScene.waveClear.test.js`.
- The guard is exactly `if (this.over || this.won) return;`, and it is the first statement of `_checkWaveComplete`.
- Commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

- **The test setup must not be vacuous.** A control test, with the same setup and no defeat, must show the bonus and the banner.

---

### Task 1: guard `_checkWaveComplete` against a finished game

**Files:**
- Modify: `src/scenes/GameScene.js` (`_checkWaveComplete`, about line 900)
- Create: `src/scenes/GameScene.waveClear.test.js`

- [ ] **Step 1: Write the failing tests** in the new file:

```js
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    Scene: class { constructor(key) { this._key = key; } },
    GameObjects: {
      Container: class {
        constructor(scene, x, y) { this.scene = scene; this.x = x; this.y = y; }
        add() {}
        setDepth() { return this; }
      },
    },
  },
}));
vi.mock('../entities/Hero.js', async () => {
  const { HEROES } = await import('../data/heroes.js');
  return {
    Hero: class {
      constructor(scene, { x, y, heroId }) {
        Object.assign(this, { x, y, heroId, def: HEROES[heroId], level: 1, dead: false });
      }
      update() {}
      destroy() {}
    },
  };
});
vi.mock('../entities/Enemy.js', () => ({
  Enemy: class { constructor(scene, opts) { Object.assign(this, opts, { dead: false }); } },
}));
vi.mock('../systems/AmbientBackgroundLayer.js', () => ({
  AmbientBackgroundLayer: class { update() {} destroy() {} },
}));

import { loadShippedDOM, liveScene, startLevel } from './gameSceneHarness.js';

// Map 0 has a story beat at wave 3: wave 3 has just been sent, and its last enemy is gone.
function waveThreeJustCleared() {
  const scene = liveScene();
  startLevel(scene, { mapId: 0, heroId: 'rael' });
  scene.waveMgr.currentWave = 3;
  scene.waveMgr.active = true;
  scene.enemies = [];
  return scene;
}
const bannerUp = () => document.getElementById('story-banner').classList.contains('visible');

describe('_checkWaveComplete once the game is over (#92)', () => {
  beforeEach(() => {
    localStorage.clear();
    loadShippedDOM();
  });

  it('control: a clear while playing pays the bonus, holds the countdown and shows the beat', () => {
    const scene = waveThreeJustCleared();
    const gold = scene.economy.gold;
    scene._checkWaveComplete();
    expect(scene.economy.gold).toBeGreaterThan(gold);
    expect(scene._countdown.held).toBe(true);
    expect(bannerUp()).toBe(true);
  });

  it('a clear on the frame the game was lost pays nothing and shows nothing', () => {
    const scene = waveThreeJustCleared();
    scene._onDefeat();
    const gold = scene.economy.gold;
    scene._checkWaveComplete();
    expect(scene.economy.gold).toBe(gold);
    expect(scene._countdown.held).toBe(false);
    expect(bannerUp()).toBe(false);
  });

  it('a clear after the game was won does nothing either', () => {
    const scene = waveThreeJustCleared();
    scene.won = true;
    const gold = scene.economy.gold;
    scene._checkWaveComplete();
    expect(scene.economy.gold).toBe(gold);
    expect(bannerUp()).toBe(false);
  });
});
```

- [ ] **Step 2: Run them to verify they fail.**
Run: `npx vitest run src/scenes/GameScene.waveClear.test.js`
Expected: the control test PASSES, which proves the setup reaches the bonus and the banner. The two game-over tests FAIL, because gold rises and the banner is up. If the control fails instead, stop and report what the setup is missing; do not change the guard to suit the test.

- [ ] **Step 3: Implement.** Make the first statement of `_checkWaveComplete`:
```js
    // A leak can end the game earlier in this frame (update() checks over only at
    // its top): a lost or won level pays no clear bonus and shows no story beat.
    if (this.over || this.won) return;
```

- [ ] **Step 4: Run them to verify they pass.**
Run: `npx vitest run src/scenes/GameScene.waveClear.test.js`
Expected: PASS (3 tests).

- [ ] **Step 5: Mutation checks.** Paste each failure into the report, then revert.
- (i) Guard only `this.over`. Expected: "after the game was won" fails.
- (ii) Guard only `this.won`. Expected: "on the frame the game was lost" fails.

- [ ] **Step 6: Run the full suite.** Run `npm test > /private/tmp/claude-501/-Users-keithtimko-projects-tower-defense/8a95f03b-58d2-452c-b9a7-6b7e063ddf52/scratchpad/t92-task1.log 2>&1; echo EXIT $?`. Expected: `EXIT 0`. Report the test and file counts.

- [ ] **Step 7: Commit** (the controller commits).
```bash
git add src/scenes/GameScene.js src/scenes/GameScene.waveClear.test.js
git commit -m "fix(waves): no clear bonus or story beat once the game is over (#92)"
```
