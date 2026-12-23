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
import { Enemy } from '../entities/Enemy.js';
import { ENEMY_DEFS } from '../data/enemies.js';

// Every Graphics method chains, which is all an Enemy needs off canvas.
const graphics = () => {
  const g = new Proxy({}, { get: () => () => g });
  return g;
};
const spawn = (type, x, def = ENEMY_DEFS[type]) => new Enemy(
  { add: { graphics, existing() {} } },
  { def, startX: x, startY: 0 },
);

// One frame of GameScene.update with everything but the heal stubbed out.
const frame = (enemies, { onEnemies = () => {} } = {}) => {
  const seenByTowers = [];
  const ctx = Object.assign(Object.create(GameScene.prototype), {
    over: false, won: false, speed: 1, _hitStopTimer: 0, _sinceHitStop: 0, _fxTime: 0, _runMs: 0,
    enemies,
    waveMgr: { currentWave: 1, update() {} },
    placementManager: { getTowers: () => [] },
    _areaEffects: { update() {} },
    _updateEnemies() { onEnemies(this); },
    _updateTowers: vi.fn(() => seenByTowers.push(enemies.map(e => e.hp))),
  });
  for (const name of [
    '_updateProjectiles', '_updateSoldiers', '_updateHero', '_updateSentries', '_updateParticles',
    '_checkWaveComplete', '_updateCountdown', '_drawFrame',
  ]) ctx[name] = () => {};
  ctx.particleSpawner = { spawnHealRing: vi.fn() };
  return {
    run: seconds => ctx.update(0, seconds * 1000), seenByTowers,
    ring: ctx.particleSpawner.spawnHealRing, ctx,
  };
};

const wounded = () => {
  const mender = spawn('mender', 0);
  const brute = spawn('brute', 40);
  brute.hp = 50;
  return { mender, brute };
};

describe('GameScene healing (#101)', () => {
  it('heals a wounded neighbour before the towers fire', () => {
    const { mender, brute } = wounded();
    const { run, seenByTowers } = frame([mender, brute]);
    run(2.5);
    expect(brute.hp).toBe(68);
    expect(seenByTowers).toEqual([[120, 68]]);
  });

  it('rings the pulse at the mender with its real radius', () => {
    // A radius no table holds, so only reading the def can pass.
    const def = { ...ENEMY_DEFS.mender, heal: { ...ENEMY_DEFS.mender.heal, radius: 73 } };
    const mender = spawn('mender', 12, def);
    const brute = spawn('brute', 40);
    brute.hp = 50;
    const { run, ring } = frame([mender, brute]);
    run(2.5);
    expect(ring.mock.calls).toEqual([[12, 0, 73]]);
  });

  it('shows no ring when nobody needed healing', () => {
    const { mender, brute } = wounded();
    brute.hp = brute.maxHp;
    const { run, ring } = frame([mender, brute]);
    run(2.5);
    expect(ring).not.toHaveBeenCalled();
  });

  it('builds the heal hooks once, not every frame', () => {
    const { mender, brute } = wounded();
    const { run, ctx } = frame([mender, brute]);
    run(0.1);
    const hooks = ctx._healHooks;
    run(0.1);
    expect(hooks).toBeDefined();
    expect(ctx._healHooks).toBe(hooks);
  });

  it('does not heal while the mender is stunned', () => {
    const { mender, brute } = wounded();
    mender.applyStatus({ type: 'stun', duration: 3 });
    frame([mender, brute]).run(2.5);
    expect(brute.hp).toBe(50);
  });

  it('does not heal in the frame the last life is lost', () => {
    const { mender, brute } = wounded();
    frame([mender, brute], { onEnemies: ctx => { ctx.over = true; } }).run(2.5);
    expect(brute.hp).toBe(50);
  });
});
