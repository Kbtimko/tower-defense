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

vi.mock('../entities/Projectile.js', () => ({
  Projectile: class { constructor(scene, opts) { Object.assign(this, opts); } },
}));

import { describe, it, expect, vi } from 'vitest';
import GameScene from './GameScene.js';

const fire = (extra, enemies) => {
  const tower = {
    type: 'archer', branch: null, x: 100, y: 100, range: 300, damage: 10, fireRate: 2,
    updatePop: () => {}, cooldown: 0, level: 1, splashRadius: 0, pierce: 0, slow: 0,
    muzzlePoint: () => ({ x: 100, y: 100 }),
    _sprite: { setFacing: vi.fn(), setState: vi.fn() },
    ...extra,
  };
  const ctx = {
    placementManager: { getTowers: () => [tower] },
    enemies,
    projectiles: [],
    _projectilePool: { acquire: opts => ({ ...opts }) },
    particleSpawner: null,
    game: { registry: { get: () => null } },
  };
  GameScene.prototype._updateTowers.call(ctx, 0.016);
  return { tower, targets: ctx.projectiles.map(p => p.target) };
};

describe('GameScene tower targeting (#100)', () => {
  // The strong enemy stands left of the tower and the leader right of it, so
  // the facing shows which of the two the tower turned to.
  const leader = { x: 150, y: 100, waypointIndex: 9, hp: 10 };
  const strong = { x: 40, y: 100, waypointIndex: 2, hp: 900 };
  const middle = { x: 130, y: 100, waypointIndex: 5, hp: 50 };

  it('fires at and faces the strong target when set', () => {
    const { tower, targets } = fire({ targetMode: 'strong' }, [leader, middle, strong]);
    expect(targets).toEqual([strong]);
    expect(tower._sprite.setFacing).toHaveBeenCalledWith(-60);
  });

  it('sends Volley\'s second shot by the same mode', () => {
    const { targets } = fire({ targetMode: 'last', shots: 2 }, [leader, middle, strong]);
    expect(targets).toEqual([strong, middle]);
  });
});
