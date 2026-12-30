import { describe, it, expect, vi } from 'vitest';
import { tickBosses, backAlong } from './bossPhases.js';
import { ENEMY_DEFS } from '../data/enemies.js';
import { findBlockingSoldier, heroBlocksEnemy } from './soldierCombat.js';
import { simulateMap } from '../sim/simulate.js';
import { MAPS } from '../data/maps.js';

const [shelled, broken, enraged] = ENEMY_DEFS.overmind.boss.phases;
const { every, hold, spawn } = shelled.hatch;
const queen = (over = {}) => ({
  def: ENEMY_DEFS.overmind, hp: 1000, maxHp: 1000, armor: ENEMY_DEFS.overmind.armor,
  x: 0, y: 0, waypointIndex: 0, dead: false, stunned: false, ...over,
});
const hooks = () => ({ isStunned: e => e.stunned, spawn: vi.fn(), onPhase: vi.fn(), onHatch: vi.fn() });
const run = (list, seconds, h, dt = 0.05) => { for (let i = 0; i < Math.round(seconds / dt); i++) tickBosses(list, dt, h); };

describe('phases', () => {
  it('stays in its shell above the first mark and breaks on it exactly', () => {
    const h = hooks();
    const q = queen({ hp: broken.below * 1000 + 1 });
    tickBosses([q], 0.01, h);
    expect(h.onPhase).not.toHaveBeenCalled();
    expect(q.armor).toBe(ENEMY_DEFS.overmind.armor);
    q.hp = broken.below * 1000;
    tickBosses([q], 0.01, h);
    expect(h.onPhase.mock.calls).toEqual([[q, 1]]);
    expect(q.armor).toBe(0);
    expect(q.hurtMult).toBeGreaterThan(1);
    expect(q.hold).toBe(broken.hold);
  });
  it('the stun runs out', () => {
    const q = queen({ hp: 600 });
    run([q], broken.hold + 0.1, hooks());
    expect(q.hold).toBe(0);
  });
  it('enrages: faster, and never held on the spot for it', () => {
    const q = queen({ hp: 600 }); const h = hooks();
    run([q], broken.hold + 0.1, h);
    q.hp = enraged.below * 1000;
    tickBosses([q], 0.01, h);
    expect(h.onPhase).toHaveBeenLastCalledWith(q, 2);
    expect(q.speedMult).toBeGreaterThan(1);
    expect(q.hold).toBe(0);
  });
  it('one huge hit still plays the break before the rage', () => {
    const q = queen({ hp: 1 }); const h = hooks();
    tickBosses([q], 0.01, h);
    expect(h.onPhase.mock.calls.map(c => c[1])).toEqual([1, 2]);
  });
  it('healing her does not give the shell back', () => {
    const q = queen({ hp: 600 }); const h = hooks();
    tickBosses([q], 0.01, h);
    q.hp = 1000;
    run([q], 1, h);
    expect(h.onPhase).toHaveBeenCalledTimes(1);
    expect(q.armor).toBe(0);
  });
  it('a dead queen changes nothing', () => {
    const h = hooks();
    tickBosses([queen({ hp: 0, dead: true })], 60, h);
    expect(h.onPhase).not.toHaveBeenCalled();
    expect(h.spawn).not.toHaveBeenCalled();
  });
  it('leaves every other enemy alone', () => {
    const titan = { ...queen({ hp: 1 }), def: ENEMY_DEFS.titan };
    const before = { ...titan };
    tickBosses([titan], 60, hooks());
    expect(titan).toEqual(before);
  });
});

describe('hatching', () => {
  it('stops, then the brood comes out when she is done', () => {
    const q = queen(); const h = hooks();
    run([q], every + 0.05, h);
    expect(h.onHatch).toHaveBeenCalledTimes(1);
    expect(q.hold).toBeGreaterThan(0);
    expect(h.spawn).not.toHaveBeenCalled();
    run([q], hold + 0.05, h);
    expect(h.spawn.mock.calls.map(c => c[1].type)).toEqual(spawn);
  });
  it('the brood is worth no gold, so holding her back earns nothing', () => {
    const h = hooks();
    run([queen()], every + hold + 0.2, h);
    for (const [, def] of h.spawn.mock.calls) expect(def.reward).toBe(0);
    expect(ENEMY_DEFS.drone.reward).toBeGreaterThan(0);
  });
  it('hatches again after the same wait', () => {
    const h = hooks();
    run([queen()], 2 * (every + hold) + 0.3, h);
    expect(h.spawn).toHaveBeenCalledTimes(2 * spawn.length);
  });
  it('a stunned queen does not hatch', () => {
    const h = hooks();
    run([queen({ stunned: true })], 3 * every, h);
    expect(h.onHatch).not.toHaveBeenCalled();
  });
  it('breaking the shell mid-hatch loses the brood, and she never hatches again', () => {
    const q = queen(); const h = hooks();
    run([q], every + 0.05, h);
    q.hp = 600;
    run([q], 3 * every, h);
    expect(h.onHatch).toHaveBeenCalledTimes(1);
    expect(h.spawn).not.toHaveBeenCalled();
  });
  it('the brood joining the list mid-pass is not ticked as a boss', () => {
    const list = [queen()]; const h = hooks();
    h.spawn = vi.fn((_b, def) => list.push({ def, hp: 1, maxHp: 1, dead: false }));
    run(list, every + hold + 0.2, h);
    expect(list).toHaveLength(1 + spawn.length);
  });
});

describe('backAlong', () => {
  const path = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }];
  it('steps back round a corner', () => {
    expect(backAlong(path, { x: 10, y: 4, waypointIndex: 1 }, 6)).toEqual({ x: 8, y: 0, waypointIndex: 0 });
  });
  it('stays put for no distance, and stops at the start of the road', () => {
    expect(backAlong(path, { x: 10, y: 4, waypointIndex: 1 }, 0)).toEqual({ x: 10, y: 4, waypointIndex: 1 });
    expect(backAlong(path, { x: 3, y: 0, waypointIndex: 0 }, 99)).toEqual({ x: 0, y: 0, waypointIndex: 0 });
  });
});

describe('arriving', () => {
  const far = { def: ENEMY_DEFS.overmind, x: 0, y: 0, waypointIndex: ENEMY_DEFS.overmind.heldFrom };
  const near = { ...far, waypointIndex: far.waypointIndex - 1 };
  const soldier = { x: 0, y: 0, dead: false, disengageLeftPx: 0 };
  it('nobody can hold her until she is clear of the portal', () => {
    expect(findBlockingSoldier(near, [soldier])).toBeNull();
    expect(heroBlocksEnemy(soldier, near)).toBe(false);
    expect(findBlockingSoldier(far, [soldier])).toBe(soldier);
    expect(heroBlocksEnemy(soldier, far)).toBe(true);
  });
});

describe('in the simulator', () => {
  it('reaching the gate costs every life, where a titan costs one', () => {
    const map = { ...MAPS[9], startLives: 500 }; // more than her brood could ever take
    const play = type => simulateMap({ map, waves: [[{ type, count: 1, interval: 1000 }]], buildPlan: () => [] });
    expect(play('titan').livesRemaining).toBe(499);
    expect(play('overmind').livesRemaining).toBe(0);
    expect(play('overmind').won).toBe(false);
  });
});
