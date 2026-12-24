import { describe, it, expect, vi } from 'vitest';
import { tickHealers } from './healPulse.js';

const SPEC = { radius: 90, interval: 2.5, fraction: 0.15 };

// maxHp differs between healer and targets, so a heal sized off the target shows.
const healer = (over = {}) => ({ def: { heal: SPEC }, x: 0, y: 0, hp: 200, maxHp: 200, dead: false, ...over });
const ally = (over = {}) => ({ def: {}, x: 10, y: 0, hp: 40, maxHp: 500, dead: false, ...over });

const hooks = (over = {}) => ({
  isStunned: e => Boolean(e.stunned),
  heal: (e, amount) => { e.hp = Math.min(e.maxHp, e.hp + amount); },
  onPulse: vi.fn(),
  ...over,
});

describe('tickHealers', () => {
  it('pulses first after one full interval, by a fraction of the healer\'s own max HP', () => {
    const h = healer(), a = ally(), k = hooks();
    tickHealers([h, a], 2.4, k);
    expect(a.hp).toBe(40);
    expect(k.onPulse).not.toHaveBeenCalled();
    tickHealers([h, a], 0.1, k);
    expect(a.hp).toBe(70);
    expect(k.onPulse).toHaveBeenCalledTimes(1);
    expect(k.onPulse).toHaveBeenCalledWith(h);
  });

  it('keeps the remainder past an interval instead of zeroing the timer', () => {
    const h = healer(), a = ally(), k = hooks();
    tickHealers([h, a], 3, k);
    expect(h.healTimer).toBeCloseTo(0.5);
    tickHealers([h, a], 2, k);
    expect(a.hp).toBe(100);
  });

  it('heals once per interval crossed in a long frame, with one onPulse', () => {
    const h = healer(), a = ally(), k = hooks();
    tickHealers([h, a], 7.6, k);
    expect(a.hp).toBe(130);
    expect(k.onPulse).toHaveBeenCalledTimes(1);
  });

  it('includes a target exactly on the radius and excludes one beyond it', () => {
    const h = healer(), on = ally({ x: 54, y: 72 }), beyond = ally({ x: 90.01 });
    tickHealers([h, on, beyond], 2.5, hooks());
    expect(on.hp).toBe(70);
    expect(beyond.hp).toBe(40);
  });

  it('does not call heal or onPulse when nobody needs it', () => {
    const k = hooks({ heal: vi.fn() });
    tickHealers([healer(), ally({ hp: 500 })], 2.5, k);
    expect(k.heal).not.toHaveBeenCalled();
    expect(k.onPulse).not.toHaveBeenCalled();
  });

  it('pulses silently with no enemies near', () => {
    const k = hooks();
    const h = healer();
    tickHealers([h], 2.5, k);
    expect(k.onPulse).not.toHaveBeenCalled();
    expect(h.healTimer).toBeCloseTo(0);
  });

  it('never heals itself or another healer', () => {
    const one = healer({ hp: 50 }), two = healer({ hp: 60, x: 5 });
    const k = hooks();
    tickHealers([one, two], 2.5, k);
    expect([one.hp, two.hp]).toEqual([50, 60]);
    expect(k.onPulse).not.toHaveBeenCalled();
  });

  it('counts every healer in range', () => {
    const a = ally();
    tickHealers([healer(), healer({ x: 20, maxHp: 100 }), a], 2.5, hooks());
    expect(a.hp).toBe(40 + 30 + 15);
  });

  it('holds a stunned healer\'s timer still', () => {
    const h = healer({ healTimer: 2, stunned: true }), a = ally();
    tickHealers([h, a], 5, hooks());
    expect(h.healTimer).toBe(2);
    expect(a.hp).toBe(40);
    h.stunned = false;
    tickHealers([h, a], 0.5, hooks());
    expect(a.hp).toBe(70);
  });

  it('ignores a dead healer and does not revive a dead target', () => {
    const a = ally(), corpse = ally({ hp: 0, dead: true });
    tickHealers([healer({ dead: true }), a], 2.5, hooks());
    expect(a.hp).toBe(40);
    tickHealers([healer(), corpse], 2.5, hooks());
    expect(corpse.hp).toBe(0);
  });

  it('works without an onPulse hook', () => {
    const a = ally();
    tickHealers([healer(), a], 2.5, hooks({ onPulse: undefined }));
    expect(a.hp).toBe(70);
  });
});
