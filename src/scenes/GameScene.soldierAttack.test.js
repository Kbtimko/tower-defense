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

import { describe, it, expect, vi } from 'vitest';

import GameScene from './GameScene.js';
import { HEROES } from '../data/heroes.js';
import { ENEMY_DEFS } from '../data/enemies.js';
import { HERO_STRIKE_FX, ENEMY_STRIKE_FX, MUZZLE_FX } from '../data/fx.js';
import { deathClass } from '../systems/hitFx.js';

// `barracks` needs level/branch: _dealDamage tags the hit via soldierSource(),
// which reads soldier.barracks.level and .branch.
const makeSoldier = (attackTimer) => ({
  damage: 5, attackRate: 1, attackTimer,
  barracks: { type: 'barracks', level: 1, branch: null },
  takeDamage: vi.fn(),
  strike: vi.fn(),
  windUp: vi.fn(),
  drawnPosition: () => ({ x: 3, y: 4 }),
});
const makeEnemy = () => ({
  x: 0, y: 0, dead: false, waypointIndex: 0, currentSpeed: 0,
  statusEffects: { stun: { active: false } },
  update() {},
});
const makeCtx = (soldier, enemy) => ({
  enemies: [enemy],
  pathMgr: { path: [{ x: 0, y: 0 }, { x: 10, y: 0 }] },
  _checkSoldierBlock: () => soldier,
  _dealDamage: vi.fn(),
});

describe('GameScene soldier attack state', () => {
  it('strikes the enemy it holds on the beat the soldier deals damage', () => {
    const soldier = makeSoldier(0);
    const enemy = makeEnemy();
    GameScene.prototype._updateEnemies.call(makeCtx(soldier, enemy), 0.016);
    expect(soldier.strike).toHaveBeenCalledWith(enemy);
  });

  it('does not strike again while the swing is on cooldown', () => {
    const soldier = makeSoldier(0.5);
    GameScene.prototype._updateEnemies.call(makeCtx(soldier, makeEnemy()), 0.016);
    expect(soldier.strike).not.toHaveBeenCalled();
  });

  it('is offered a wind-up between blows, on the enemy it holds', () => {
    const soldier = makeSoldier(0.5);
    const enemy = makeEnemy();
    const ctx = makeCtx(soldier, enemy);
    GameScene.prototype._updateEnemies.call(ctx, 0.016);
    expect(soldier.windUp).toHaveBeenCalledWith(enemy);
    expect(ctx._dealDamage).not.toHaveBeenCalled();
  });
});

describe('GameScene blow effects', () => {
  const spawner = () => ({ spawnMuzzleFlash: vi.fn() });

  it('an enemy blow shows on the soldier only on the frame it lands, by the size of the enemy', () => {
    for (const [type, lands, calls] of [['drone', false, []], ['drone', true, [[3, 4, 'bite']]], ['titan', true, [[3, 4, 'slam']]]]) {
      const enemy = { ...makeEnemy(), def: { type }, strike: () => lands };
      const ctx = { ...makeCtx(makeSoldier(0.5), enemy), particleSpawner: spawner(), _drawEnemyBlow: GameScene.prototype._drawEnemyBlow };
      GameScene.prototype._updateEnemies.call(ctx, 0.016);
      expect(ctx.particleSpawner.spawnMuzzleFlash.mock.calls).toEqual(calls);
    }
  });

  it('a hero blow shows on the enemy; only the archer draws a streak', () => {
    for (const heroId of Object.keys(HEROES)) {
      const ctx = { hero: { heroId, x: 0, y: 0, struck: { x: 60, y: 80 } }, bolts: [], particleSpawner: spawner() };
      GameScene.prototype._drawHeroBlow.call(ctx);
      expect(ctx.particleSpawner.spawnMuzzleFlash).toHaveBeenCalledWith(60, 80, HERO_STRIKE_FX[heroId].fx);
      expect(ctx.bolts, heroId).toHaveLength(heroId === 'scout' ? 1 : 0);
      // From the bow, not the chest.
      if (heroId === 'scout') expect(Math.hypot(ctx.bolts[0].x1, ctx.bolts[0].y1)).toBeCloseTo(HERO_STRIKE_FX.scout.streak.reach, 6);
    }
  });

  it('every blow names an effect that exists', () => {
    const keys = [...Object.values(HERO_STRIKE_FX).map(l => l.fx), ...Object.values(ENEMY_STRIKE_FX)];
    for (const k of keys) expect(MUZZLE_FX, k).toHaveProperty(k);
    expect(Object.keys(ENEMY_STRIKE_FX).sort()).toEqual([...new Set(Object.keys(ENEMY_DEFS).map(deathClass))].sort());
  });
});
