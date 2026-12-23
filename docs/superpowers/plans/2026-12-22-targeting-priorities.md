# Tower Targeting Priorities Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:subagent-driven-development. Spec: `docs/superpowers/specs/2026-12-22-targeting-priorities-design.md`.

**Goal:** each firing tower has a player-chosen target mode, changed from its ring.

**Architecture:** mode table in `src/data/targeting.js`; pure selection in `src/systems/targeting.js`, used by both GameScene and the simulator; a ring item and an inspector line expose it.

## Global Constraints
- `first` must reproduce today's selection exactly; `npm run balance` stays byte-identical.
- TDD: see each new test fail first. No test may pass because expected and actual coincide: give the four modes four different winners.
- Vanilla JS; comments say why. Stage explicit paths only.

## Task 1: selection logic
**Files:** create `src/data/targeting.js`, `src/systems/targeting.js`, `src/systems/targeting.test.js`; modify `src/systems/towerShot.js` + test, `src/entities/Tower.js` + test, `src/scenes/GameScene.js` (`_updateTowers`), `src/sim/simulate.js`.

**Interfaces**
- `TARGET_MODES`: frozen array of `{ id, label, hint }` in cycle order, ids `first,last,strong,close`; `DEFAULT_TARGET_MODE = 'first'`.
- `targetMode(id)` returns the entry, or the default entry for an unknown id; `nextTargetMode(id)` returns the next id, wrapping.
- `compareTargets(modeId, tower)` returns a comparator (negative = `a` preferred): first `b.waypointIndex - a.waypointIndex`; last the reverse; strong `b.hp - a.hp`, then first; close squared distance to the tower, then first.
- `pickTarget(modeId, tower, inRange)` returns the best enemy or null; the earliest in the list wins a full tie (scan with strict `< 0`, no sort).
- `shotTargets(shots, primary, inRange, compare = compareTargets('first'))` orders the extra shots; the default keeps current results.
- `Tower.targetMode = DEFAULT_TARGET_MODE`, untouched by `upgrade()`. The sim's `makeTower` sets nothing; the unknown-id rule covers it.

- [ ] Tests: each mode's distinct winner; ties; empty list; single enemy; unknown mode; cycle wraps; Volley's second shot follows `strong`; upgrade keeps the mode; GameScene's `_updateTowers` fires at the `strong` target when set.
- [ ] Implement, run the touched tests, commit.

## Task 2: ring item, peek and inspector
**Files:** modify `src/data/radial.js` (`target: 180`), `src/systems/radialItems.js`, `src/scenes/GameScene.js` (`_onRadialActivate`, `_fillRingPeek`), `src/systems/towerDetail.js`, and their tests.

- Item for `fireRate > 0` defs only (gate on the def, since live fire rate can be modified), first in the list so Tab order stays clockwise from the west: `{ id: 'target', slot: RING_ANGLES.target, icon: '◎', label, cost: null, variant: 'primary', state: 'ready', ariaLabel: 'Archer targets first enemy. Change to last' }`, built from the mode table.
- Activating sets `selectedTower.targetMode = nextTargetMode(...)` then `_refreshRadial()`.
- Peek: header `Target: <label>`, line `hint`. Inspector stats gain `Targets: <label>`.

- [ ] Tests: present for all five firing towers at L1, L3, L4, absent for barracks; no two items share a slot; activate steps the mode, keeps the ring open, spends no gold; wraps after four; touch needs one tap; peek and inspector text.
- [ ] Implement, run the touched tests, commit.

## Task 3: verify (controller)
- [ ] Full suite in parallel shards, lint, build, `npm run balance` diff against base.
- [ ] Mutations: ignore the mode in `_updateTowers`; drop the comparator from `shotTargets`; skip `_refreshRadial`. Each must fail a named test.
- [ ] Live: real clicks on desktop and iPhone; `npm run matrix`.
