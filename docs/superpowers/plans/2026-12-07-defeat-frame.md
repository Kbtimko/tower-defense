# Defeat Frame Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Once a leak ends the game, the rest of that frame pays no kill, ticks no countdown and runs no system, but still draws once.

**Architecture:** A `break` in `_updateEnemies` after a leak that ends the game, and an early return in `update()` right after `_updateEnemies` that first calls a new `_drawFrame(dtMs)` (the existing draw block, moved unchanged). Tests extend `GameScene.countdown.test.js`, whose `frameScene()` runs the real `update()`, economy, wave manager and countdown with every system stubbed.

**Tech Stack:** Vanilla ES modules, Phaser 3 (mocked), Vitest 2 + jsdom.

**Spec:** `docs/superpowers/specs/2026-12-07-defeat-frame-design.md`

## Global Constraints

- Only `src/scenes/GameScene.js` changes in source; the tests are a new `describe` block appended to `src/scenes/GameScene.countdown.test.js`.
- The draw block moves into `_drawFrame(dtMs)` with its lines unchanged and in the same order.
- Commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

- **The control must differ from the defeat case only in `lives`,** so the defeat assertions cannot pass because the setup never reaches a kill.
- **The existing E6 test** ("never sends after a defeat earlier in the same frame") must still pass unchanged.

---

### Task 1: stop the simulation on the defeat frame

**Files:**
- Modify: `src/scenes/GameScene.js` (`update()` at about line 757; the leak branch of `_updateEnemies` at about line 1008)
- Test: `src/scenes/GameScene.countdown.test.js` (append)

- [ ] **Step 1: Write the failing tests.** Append to `GameScene.countdown.test.js`. `frameScene`, `sendAndSpawnAll`, `stillEnemy`, `enemyAtBase`, `loadShippedDOM`, `vi`, `describe`, `it`, `expect` and `beforeEach` already exist in the file.

```js
describe('the defeat frame (#94)', () => {
  beforeEach(loadShippedDOM);

  const SYSTEMS = ['_updateTowers', '_updateProjectiles', '_updateSoldiers', '_updateHero', '_updateSentries', '_updateParticles'];

  // A leaker at the base, then an enemy a soldier melee-kills in the same pass,
  // then one that holds the board so the wave does not clear.
  function leakThenMeleeKill(lives) {
    const scene = sendAndSpawnAll(frameScene());
    scene.particles = [];
    scene.killGoldMult = 1;
    scene.economy.lives = lives;
    const victim = stillEnemy({
      reward: 40, def: { reward: 40, color: 0xffffff, radius: 10 },
      takeDamage() { this.dead = true; },
    });
    const blocker = {
      takeDamage() {}, attackTimer: 0, damage: 99, attackRate: 1, _sprite: null,
      barracks: { level: 1, branch: null }, drawnPosition: () => ({ x: 0, y: 0 }),
    };
    scene._checkSoldierBlock = (e) => (e === victim ? blocker : null);
    scene.enemies = [enemyAtBase(), victim, stillEnemy()];
    // The setup frames already called every stub; count only the frame under test.
    for (const m of [...SYSTEMS, '_drawSelectionRing', '_drawTierRings']) scene[m].mockClear();
    vi.spyOn(scene._areaEffects, 'update');
    vi.spyOn(scene.gfx, 'clear');
    vi.spyOn(scene, '_renderWaveButton');
    return scene;
  }

  it('control: with a life left, the melee kill pays and every system runs', () => {
    const scene = leakThenMeleeKill(2);
    const earned = scene.economy.earned;
    const rem = scene._countdown.remainingMs;
    scene.update(0, 16);
    expect(scene.over).toBe(false);
    expect(scene.kills).toBe(1);
    expect(scene.economy.earned - earned).toBe(Math.round(40 * RM));
    for (const m of SYSTEMS) expect(scene[m]).toHaveBeenCalledTimes(1);
    expect(scene._areaEffects.update).toHaveBeenCalledTimes(1);
    expect(scene._countdown.remainingMs).toBe(rem - 16);
    expect(scene._renderWaveButton).toHaveBeenCalledTimes(1);
  });

  it('the last life: no kill, no gold, no system, no countdown tick', () => {
    const scene = leakThenMeleeKill(1);
    const earned = scene.economy.earned;
    const gold = scene.economy.gold;
    const rem = scene._countdown.remainingMs;
    scene.update(0, 16);
    expect(scene.over).toBe(true);
    expect(scene.kills).toBe(0);
    expect(scene.economy.earned).toBe(earned);
    expect(scene.economy.gold).toBe(gold);
    for (const m of SYSTEMS) expect(scene[m]).not.toHaveBeenCalled();
    expect(scene._areaEffects.update).not.toHaveBeenCalled();
    expect(scene._countdown.remainingMs).toBe(rem);
    expect(scene._renderWaveButton).not.toHaveBeenCalled();
  });

  it('the defeat frame still draws once', () => {
    const scene = leakThenMeleeKill(1);
    scene.update(0, 16);
    expect(scene.gfx.clear).toHaveBeenCalledTimes(1);
    expect(scene._drawSelectionRing).toHaveBeenCalledTimes(1);
    expect(scene._drawTierRings).toHaveBeenCalledTimes(1);
  });
});
```

- [ ] **Step 2: Run them to verify they fail.**
Run: `npx vitest run src/scenes/GameScene.countdown.test.js`
Expected: the control and "still draws once" PASS (today every frame draws), and "the last life" FAILS (kills 1, systems called). If the control fails, stop and report what the setup is missing; do not change the fix to suit the test.

- [ ] **Step 3: Implement.**
- (a) In `_updateEnemies`, immediately after `this._pulseLifeLost();` in the leak branch, add:
```js
        // The base fell: no later enemy in this pass may be melee-killed for gold
        // behind the results, which have already read the kills and gold.
        if (this.over) break;
```
- (b) Move the draw block at the end of `update()` (from `this.gfx.clear();` through `this._drawTierRings();`, lines unchanged and in order) into a new method directly after `update()`:
```js
  _drawFrame(dtMs) {
    this.gfx.clear();
    // …the moved lines…
    this._drawTierRings();
  }
```
and end `update()` with `this._drawFrame(dtMs);` where the block was.
- (c) In `update()`, immediately after `this._updateEnemies(dt);`, add:
```js
    // A last leak ends the game inside _updateEnemies, and the check above ran
    // before it: nothing below may pay, level the hero or tick the countdown behind
    // the results. Still draw, so the modes _onDefeat cancelled are drawn cleared.
    if (this.over) { this._drawFrame(dtMs); return; }
```

- [ ] **Step 4: Run them to verify they pass.**
Run: `npx vitest run src/scenes/GameScene.countdown.test.js`
Expected: PASS, including the existing E6 test.

- [ ] **Step 5: Mutation checks.** Paste each failure into the report, then revert.
- (i) Delete the `update()` early-return line. Expected: "the last life" fails on the systems/countdown assertions.
- (ii) Delete the `break` line only. Expected: "the last life" fails on `kills` (1, expected 0).
- (iii) Replace the early return with `if (this.over) return;` (no draw). Expected: "still draws once" fails.

- [ ] **Step 6: Run the full suite.** Run `npm test > /private/tmp/claude-501/-Users-keithtimko-projects-tower-defense/8a95f03b-58d2-452c-b9a7-6b7e063ddf52/scratchpad/t94-task1.log 2>&1; echo EXIT $?`. Expected: `EXIT 0`. Report the test and file counts.

- [ ] **Step 7: Commit** (the controller commits).
```bash
git add src/scenes/GameScene.js src/scenes/GameScene.countdown.test.js
git commit -m "fix(game): the defeat frame stops simulating once the base falls (#94)"
```
