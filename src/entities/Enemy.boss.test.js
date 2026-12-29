import { describe, it, expect, vi } from 'vitest';
vi.mock('phaser', () => ({
  default: { GameObjects: { Container: class {
    constructor(scene, x, y) { Object.assign(this, { scene, x, y }); }
    add() {} addAt() {} setDepth() { return this; }
  } } },
}));
import { Enemy } from './Enemy.js';
import { ENEMY_DEFS } from '../data/enemies.js';

const gfx = () => new Proxy({ setVisible(v) { this.visible = v; return this; } }, { get: (t, k) => (k in t ? t[k] : () => {}) });
function make(type) {
  const scene = {
    add: { graphics: gfx, existing() {} }, events: { emit: vi.fn() },
    game: { registry: { get: () => null } }, particleSpawner: { emitStatus: vi.fn() },
  };
  const e = new Enemy(scene, { def: ENEMY_DEFS[type], startX: 0, startY: 0 });
  e._sprite = { active: true, setState: vi.fn(), setVariant: vi.fn(), setFlash: vi.fn(), setSquash() {}, setBaseTint() {}, getDisplaySize: () => ({ width: 100, height: 200 }) };
  return e;
}

describe('Enemy as the final boss', () => {
  it('speedMult moves her faster, slowed or not', () => {
    const e = make('overmind');
    e.speedMult = 2;
    expect(e.currentSpeed).toBe(2 * ENEMY_DEFS.overmind.speed);
    e.applyStatus({ type: 'slow', duration: 1, factor: 0.5 });
    expect(e.currentSpeed).toBe(ENEMY_DEFS.overmind.speed);
  });
  it('hurtMult raises the damage of every hit', () => {
    const e = make('overmind');
    e.armor = 0;
    const before = e.takeDamage(100);
    e.hurtMult = 1.25;
    expect(e.takeDamage(100)).toBeCloseTo(1.25 * before);
  });
  it('plays the break over the change of look, and only changes look when she does not stop', () => {
    const e = make('overmind');
    e.hold = 2; e.enterPhase(1);
    expect(e._sprite.setState.mock.calls).toEqual([['shatter']]);
    expect(e._sprite.setVariant.mock.calls).toEqual([['t2']]);
    e.hold = 0; e.enterPhase(2);
    expect(e._sprite.setState).toHaveBeenCalledOnce();
    expect(e._sprite.setVariant).toHaveBeenLastCalledWith('t3');
  });
  it('flashes at most every so often, where a titan flashes on each hit', () => {
    const flashes = type => {
      const e = make(type);
      e.hp = e.maxHp = 1e6;
      for (let i = 0; i < 10; i++) { e.takeDamage(30); e.update(0.2); }
      return e._sprite.setFlash.mock.calls.filter(([on]) => on).length;
    };
    expect(flashes('titan')).toBe(10);
    expect(flashes('overmind')).toBeLessThanOrEqual(4);
    expect(flashes('overmind')).toBeGreaterThan(1);
  });
  it('trails embers once enraged', () => {
    const e = make('overmind');
    e.update(0.1);
    expect(e.scene.particleSpawner.emitStatus).not.toHaveBeenCalled();
    e.speedMult = 1.8;
    e.update(0.1);
    expect(e.scene.particleSpawner.emitStatus).toHaveBeenCalledWith('rage', e, 0.1);
  });
  it('has no small HP bar, and shakes the map when she dies', () => {
    const e = make('overmind');
    expect(e._hpBar.visible).toBe(false);
    expect(make('titan')._hpBar.visible).not.toBe(false);
    e.takeDamage(1e6);
    expect(e.scene.events.emit).toHaveBeenCalledWith('boss-died', { bossType: 'overmind' });
  });
});
