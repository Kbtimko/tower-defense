# Life-lost Flash Outlives Level Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Leaving a level stops the life-lost red frame flash so it never plays over MapSelect or a retried level.

**Architecture:** One line in `GameScene.shutdown()` removes `life-lost-frame` from `#game`, beside the #93 overlay cleanup.

**Tech Stack:** Phaser 3, vanilla JS, Vitest + jsdom.

**Spec:** docs/superpowers/specs/2026-12-07-life-lost-flash-outlives-level-design.md

## Global Constraints
- Class name: `life-lost-frame`; element id: `game`.
- Do not change `_resetHudPulses()` (its test pins it to `#hud-layer`).
- Do not commit; the controller commits.

## Review Focus
- Abandon within 450 ms of a leak: the frame must be gone on MapSelect (test 1).
- RETRY within 450 ms: gone at the new level's start, and the next leak still flashes (test 2).
- `#game` absent from the DOM: dropped during execution (unreachable: `#story-banner` lives inside `#game`, so `shutdown()` already needs it). Test 3 and Step 5's `?.` mutation below were not built.

---

### Task 1: Clear the frame flash on shutdown

**Files:**
- Modify: `src/scenes/GameScene.js` (`shutdown()`, right after `this._waveBanner?.hide();`)
- Test: `src/scenes/GameScene.shutdown.test.js` (new describe block after the `(#93)` block)

**Interfaces:**
- Consumes: `liveScene`, `startLevel`, `loadShippedDOM` (already imported in the test file); `scene._pulseLifeLost()`; `scene._retry()`; `scene.scene.restart` mock.

- [ ] **Step 1: Write the failing tests** — append to `src/scenes/GameScene.shutdown.test.js`:

```js
describe('GameScene.shutdown life-lost frame (#95)', () => {
  beforeEach(() => {
    localStorage.clear();
    loadShippedDOM();
  });
  const flashing = () => document.getElementById('game').classList.contains('life-lost-frame');

  it('leaving the level stops the red frame flash', () => {
    const scene = liveScene();
    startLevel(scene, { mapId: 0, heroId: 'rael' });
    scene._pulseLifeLost();
    expect(flashing()).toBe(true);
    scene.events.emit('shutdown');
    expect(flashing()).toBe(false);
  });

  it('a RETRY starts without the flash, and the next leak still flashes', () => {
    const scene = liveScene();
    startLevel(scene, { mapId: 0, heroId: 'rael' });
    scene._pulseLifeLost();
    scene._retry();
    expect(scene.scene.restart).toHaveBeenCalledTimes(1);
    expect(flashing()).toBe(false);
    scene._pulseLifeLost();
    expect(flashing()).toBe(true);
  });

  it('shutdown without #game in the DOM does not throw', () => {
    const scene = liveScene();
    startLevel(scene, { mapId: 0, heroId: 'rael' });
    document.getElementById('game').remove();
    expect(() => scene.events.emit('shutdown')).not.toThrow();
  });
});
```

- [ ] **Step 2: Run and confirm tests 1 and 2 fail** (test 3 passes before the fix; it guards the optional chaining)

Run: `npx vitest run src/scenes/GameScene.shutdown.test.js`
Expected: the two `#95` flash tests FAIL at `expect(flashing()).toBe(false)` (received `true`).

- [ ] **Step 3: Implement** — in `GameScene.shutdown()` immediately after `this._waveBanner?.hide();` add:

```js
    document.getElementById('game')?.classList.remove('life-lost-frame');
```

and change the comment above `this._waveBanner?.hide();` so its first line reads `// Also outside #hud-layer: a boss pulse or the life-loss frame (both z 7) or a toast (z 30) would play on` (the two lines after it unchanged).

- [ ] **Step 4: Run the file, then the full suite**

Run: `npx vitest run src/scenes/GameScene.shutdown.test.js` → all PASS.
Run: `npm run test` → all PASS; report the test and file counts.

- [ ] **Step 5: Mutation check** — temporarily delete the new line, rerun the file, confirm exactly the two flash tests fail (paste the output in the report), restore the line, rerun → PASS. Then also mutate test 3's guard: change `?.classList` to `.classList`, confirm test 3 fails, restore.
