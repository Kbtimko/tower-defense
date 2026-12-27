import { describe, it, expect, vi } from 'vitest';
vi.mock('phaser', () => ({ default: { Scene: class {}, GameObjects: { Container: class {} }, Math: {}, BlendModes: {} } }));
import GameScene from './GameScene.js';
import { Enemy } from '../entities/Enemy.js';

const sprite = () => ({ turns: true, turnToward: vi.fn(), setHeading: vi.fn(), setFacing: vi.fn(), setState: vi.fn(), endAttack: vi.fn() });

describe('turning towers in the frame loop', () => {
  const run = (cooldown, turns = true) => {
    const s = Object.assign(sprite(), { turns });
    const tower = { x: 0, y: 0, range: 100, fireRate: 1, cooldown, targetMode: 'first', type: 'cannon', level: 1, _sprite: s, updatePop() {}, muzzlePoint: vi.fn(() => ({ x: 0, y: 0 })) };
    const scene = {
      placementManager: { getTowers: () => [tower] }, enemies: [{ x: 30, y: 40, waypointIndex: 1, hp: 5 }],
      game: { registry: { get: () => null } }, projectiles: [], _projectilePool: { acquire: vi.fn(() => ({})) },
    };
    GameScene.prototype._updateTowers.call(scene, 0.1);
    return { s, scene, tower };
  };
  it('follows its target while reloading, without firing', () => {
    const { s, scene } = run(5);
    expect(s.turnToward.mock.calls[0].slice(0, 2)).toEqual([30, 40]);
    expect(scene.projectiles).toHaveLength(0);
  });
  it('is fully round before the muzzle point is read', () => {
    const { s, scene, tower } = run(0);
    expect(scene.projectiles).toHaveLength(1);
    expect(s.setHeading).toHaveBeenCalledWith(30, 40);
    expect(s.setHeading.mock.invocationCallOrder[0]).toBeLessThan(tower.muzzlePoint.mock.invocationCallOrder[0]);
  });
  it('leaves art without headings alone', () => {
    expect(run(5, false).s.turnToward).not.toHaveBeenCalled();
    const ready = run(0, false);
    expect(ready.scene.projectiles).toHaveLength(1);
    expect(ready.s.turnToward).not.toHaveBeenCalled();
  });
});

it('a held enemy faces its blocker and swings', () => {
  const s = sprite();
  Enemy.prototype.strike.call({ x: 10, y: 10, _sprite: s }, { x: 4, y: 30 });
  expect(s.setHeading).toHaveBeenCalledWith(-6, 20);
  expect(s.setState).toHaveBeenCalledWith('attack');
});
