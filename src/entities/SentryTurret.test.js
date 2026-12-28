import { describe, it, expect, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    GameObjects: {
      Container: class {
        constructor(scene, x, y) { this.scene = scene; this.x = x; this.y = y; this.destroyed = false; }
        add() {}
        setDepth() { return this; }
        destroy() { this.destroyed = true; }
      }
    }
  }
}));

vi.mock('./Projectile.js', () => ({
  Projectile: class {
    constructor(scene, opts) { Object.assign(this, opts); this.scene = scene; }
  },
}));

import { SentryTurret } from './SentryTurret.js';

const makeGraphics = () => ({ clear(){}, fillStyle(){}, fillCircle(){}, fillRect(){}, lineStyle(){}, strokeCircle(){}, strokeRect(){} });
const makeScene = () => ({
  add: { graphics: () => makeGraphics(), existing() {} },
  projectiles: [],
});
const makeEnemy = (x, y) => ({ x, y, dead: false });

describe('SentryTurret', () => {
  it('despawns after lifespan and returns false from update', () => {
    const scene = makeScene();
    const s = new SentryTurret(scene, { x: 0, y: 0, ownerHeroId: 'engineer' });
    const result = s.update(13, []);
    expect(result).toBe(false);
    expect(s.destroyed).toBe(true);
  });

  it('fires at the nearest enemy in range and pushes a Projectile into scene.projectiles', () => {
    const scene = makeScene();
    const s = new SentryTurret(scene, { x: 0, y: 0, ownerHeroId: 'engineer' });
    const inRangeNear = makeEnemy(30, 0);
    const inRangeFar  = makeEnemy(80, 0);
    const outOfRange  = makeEnemy(200, 0);
    s.update(1.5, [inRangeNear, inRangeFar, outOfRange]);
    expect(scene.projectiles.length).toBe(1);
    expect(scene.projectiles[0].target).toBe(inRangeNear);
    expect(scene.projectiles[0].damage).toBe(15);
    expect(scene.projectiles[0].towerType).toBe('archer');
    expect(scene.projectiles[0].tier).toBe(1);
  });

  it('acquires from the scene projectile pool when present, with sentry visuals', () => {
    const scene = makeScene();
    scene._projectilePool = { acquire: vi.fn((o) => o) };
    const s = new SentryTurret(scene, { x: 0, y: 0, ownerHeroId: 'engineer' });
    s.update(1.5, [makeEnemy(30, 0)]);
    expect(scene._projectilePool.acquire).toHaveBeenCalledTimes(1);
    const shot = scene._projectilePool.acquire.mock.calls[0][0];
    expect(shot.towerType).toBe('archer');
    expect(shot.fxType).toBe('sentry');
    expect(scene.projectiles).toEqual([shot]);
  });

  it('does not fire when no enemy is in range', () => {
    const scene = makeScene();
    const s = new SentryTurret(scene, { x: 0, y: 0, ownerHeroId: 'engineer' });
    s.update(1.5, [makeEnemy(500, 500)]);
    expect(scene.projectiles.length).toBe(0);
  });

  it('respects fire rate cooldown between shots', () => {
    const scene = makeScene();
    const s = new SentryTurret(scene, { x: 0, y: 0, ownerHeroId: 'engineer' });
    const e = makeEnemy(30, 0);
    s.update(0.5, [e]);
    s.update(0.5, [e]);
    s.update(0.2, [e]);
    expect(scene.projectiles.length).toBe(2);
  });

  it('skips dead enemies when picking target', () => {
    const scene = makeScene();
    const s = new SentryTurret(scene, { x: 0, y: 0, ownerHeroId: 'engineer' });
    const dead  = { x: 30, y: 0, dead: true };
    const alive = makeEnemy(60, 0);
    s.update(1.5, [dead, alive]);
    expect(scene.projectiles.length).toBe(1);
    expect(scene.projectiles[0].target).toBe(alive);
  });

  it('does not burst-fire when an enemy appears after a long idle period', () => {
    const scene = makeScene();
    const s = new SentryTurret(scene, { x: 0, y: 0, ownerHeroId: 'engineer' });
    // No enemies for 5 seconds — cooldown must NOT drift unboundedly negative.
    s.update(5.0, []);
    // Enemy appears — single shot fires, then normal cadence.
    const e = makeEnemy(30, 0);
    s.update(0.016, [e]);   // first shot
    s.update(0.016, [e]);   // should NOT fire — 1/rate hasn't elapsed
    s.update(0.016, [e]);   // ditto
    expect(scene.projectiles.length).toBe(1);
  });
});

describe('SentryTurret aiming', () => {
  const spied = () => {
    const scene = makeScene();
    const s = new SentryTurret(scene, { x: 100, y: 100, ownerHeroId: 'engineer' });
    s._sprite = { turnToward: vi.fn(), setHeading: vi.fn(), setState: vi.fn(), muzzleOffset: () => ({ x: 16, y: -3 }) };
    return { scene, s };
  };

  it('fires from its barrel tip, pointing at the target', () => {
    const { scene, s } = spied();
    s.update(0.1, [makeEnemy(130, 100)]);
    expect(s._sprite.setHeading).toHaveBeenCalledWith(30, 0);
    expect(scene.projectiles[0]).toMatchObject({ x: 116, y: 97 });
  });

  it('keeps tracking between shots', () => {
    const { scene, s } = spied();
    s.update(0.1, [makeEnemy(130, 100)]);
    s.update(0.1, [makeEnemy(100, 140)]);
    expect(scene.projectiles).toHaveLength(1);
    expect(s._sprite.turnToward).toHaveBeenLastCalledWith(0, 40, expect.any(Number), 0.1);
  });
});
