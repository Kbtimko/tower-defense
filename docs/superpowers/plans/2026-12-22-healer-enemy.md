# Veth Mender Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:subagent-driven-development. Spec: `docs/superpowers/specs/2026-12-22-healer-enemy-design.md`.

**Goal:** a healing enemy, playable on seven maps and modelled by the simulator.

**Architecture:** the ability is data on the enemy def (`heal`); one pure function applies it for both the game and the simulator; the look is a tint and badge over existing art.

## Global Constraints
- All numbers live in `src/data/`. Heal rule shared by game and simulator, in a module that loads in plain Node.
- `totalEnemyHpForMap` is unchanged for every map; waves of map ids 0, 1 and 7 are untouched.
- Existing tests pass unmodified, except exact lists of enemy types, which gain `mender` in table order.
- TDD, each new test seen failing first. Comments say why. Stage explicit paths only.

## Task 1: the enemy and its heal rule
**Files:** create `src/systems/healPulse.js` + test; modify `src/data/enemies.js` + test, `src/data/weaknessMatrix.js` + test, `src/data/fx.js` (`DEATH_CLASS` small), `src/entities/Enemy.js` + test, `src/scenes/GameScene.js`, `src/sim/simulate.js` + test; create `src/scenes/GameScene.healer.test.js`.

- `ENEMY_DEFS.mender` goes last in the table, stats and `heal` per spec. `ENEMY_TYPES` in weaknessMatrix is a hand list: derive it from `ENEMY_DEFS` if that causes no import cycle, else add `mender`.
- `tickHealers(enemies, dt, { isStunned, heal, onPulse })`: for each living enemy with `def.heal`, unless stunned, advance `enemy.healTimer` (missing = 0) by `dt`; per full interval crossed, call `heal(target, healer.maxHp * fraction)` for each living non-healer below max HP within `radius` (inclusive); if at least one was healed, call `onPulse(healer)` once. Subtract the interval rather than zeroing.
- `Enemy.heal(amount)`: no-op when dead; caps at `maxHp`; redraws the HP bar.
- Both callers run it after the dead are swept from the enemy pass and before towers fire; in GameScene that is after the `this.over` return.
- Until Task 3 no wave spawns it, so the "every defined enemy is reachable" test in `waves.test.js` fails. In this task swap one brute for one mender on map id 2's eighth wave (index 7), listed after the brutes.

## Task 2: the look and the words
**Files:** modify `src/data/sprites.js` + test, `src/systems/EntitySprite.js` + test, `src/entities/Enemy.js` + test, `src/systems/ParticleSpawner.js` + test, `src/scenes/GameScene.js` + healer test, `src/systems/entityDescriptors.js` + test, `src/ui/CodexOverlay.js` + test, `src/ui/WavePreviewPopover.js` + test, `public/assets/sprites/PROMPTS.md`.

- Manifest entry `enemy/mender` points at the brute sheets with scale 0.75, `ground` scaled to match, and `tint: 0x6effaa`. EntitySprite applies `tint` whenever no status tint or flash is active, death frames included.
- Badge: its own Graphics drawn once above the HP bar (`hpBarGeometry`), only for defs with `heal`; hidden in `playDeathAnimation`. Its sizes and colours go in `STATUS_DRAW` in `fx.js`.
- `spawnHealRing(x, y, radius)` follows `spawnEMPRing`; share one private ring helper instead of a third copy. GameScene calls it from `onPulse`.
- `describeEnemy` gains `ability`: `Heals nearby enemies every 2.5s` built from the def, or null. Codex and wave preview show it when present.

## Task 3: waves
**Files:** modify `src/data/waves.js` + `waves.test.js`.

- Place menders per the spec's Waves section. Tests, derived from the tables: debut is id 2; absent from 0, 1 and 7; each mender group directly follows a brute group; at most four per wave; the HP budgets already pinned stay.
- Tune with `npm run balance` to meet the spec's Success section. If it cannot be met by placement, change `heal.fraction` (0.10 to 0.20) and report it.

## Task 4: verify (controller)
- [ ] Suite in shards, lint, build, balance before and after.
- [ ] Mutations: skip the stun check; heal past max; let menders heal menders; do not call `tickHealers` in GameScene, then in the simulator. Each must fail a named test.
- [ ] Live on desktop and iPhone: injured enemy gains HP near a mender, stops on stun and on death; ring, badge and tint look right; codex and preview text. `npm run matrix`, `npm run perf`.
