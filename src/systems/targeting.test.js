import { describe, it, expect } from 'vitest';
import { TARGET_MODES, DEFAULT_TARGET_MODE, targetMode, nextTargetMode } from '../data/targeting.js';
import { compareTargets, pickTarget } from './targeting.js';

const tower = { x: 100, y: 100 };
const en = (x, y, waypointIndex, hp = 100) => ({ x, y, waypointIndex, hp });

describe('target modes', () => {
  it('lists the four modes in cycle order, frozen, defaulting to first', () => {
    expect(TARGET_MODES.map(m => m.id)).toEqual(['first', 'last', 'strong', 'close']);
    expect(TARGET_MODES.map(m => m.label)).toEqual(['First', 'Last', 'Strong', 'Close']);
    expect(TARGET_MODES.every(m => m.hint.length > 0)).toBe(true);
    expect(Object.isFrozen(TARGET_MODES)).toBe(true);
    expect(DEFAULT_TARGET_MODE).toBe('first');
  });

  it('falls back to the default for an unknown or missing id', () => {
    expect(targetMode('strong').id).toBe('strong');
    expect(targetMode('nope').id).toBe('first');
    expect(targetMode(undefined).id).toBe('first');
  });

  it('cycles through the modes and wraps', () => {
    expect(['first', 'last', 'strong', 'close'].map(nextTargetMode))
      .toEqual(['last', 'strong', 'close', 'first']);
    // Unknown means the default, so the next step is the one after it.
    expect(nextTargetMode(undefined)).toBe('last');
  });
});

describe('pickTarget', () => {
  // One distinct winner per mode, none of them at the head of the list.
  const filler = en(150, 100, 3, 40);
  const close = en(110, 100, 4, 30);
  const strong = en(180, 100, 5, 900);
  const first = en(300, 100, 9, 10);
  const last = en(250, 100, 1, 20);
  const inRange = [filler, close, strong, first, last];

  it.each([
    ['first', first],
    ['last', last],
    ['strong', strong],
    ['close', close],
  ])('%s picks its own enemy', (mode, expected) => {
    expect(pickTarget(mode, tower, inRange)).toBe(expected);
  });

  it('treats an unknown or missing mode as first', () => {
    expect(pickTarget('nope', tower, inRange)).toBe(first);
    expect(pickTarget(undefined, tower, inRange)).toBe(first);
  });

  it('returns null with nothing in range, and the only enemy in every mode', () => {
    for (const { id } of TARGET_MODES) {
      expect(pickTarget(id, tower, [])).toBeNull();
      expect(pickTarget(id, tower, [strong])).toBe(strong);
    }
  });

  it('breaks an equal-hp or equal-distance tie by furthest along', () => {
    const behind = en(90, 100, 2, 500), ahead = en(110, 100, 6, 500);
    expect(pickTarget('strong', tower, [behind, ahead])).toBe(ahead);
    expect(pickTarget('close', tower, [behind, ahead])).toBe(ahead);
  });

  it('keeps the earlier enemy on a full tie', () => {
    const a = en(90, 100, 2, 500), b = en(110, 100, 2, 500);
    for (const { id } of TARGET_MODES) {
      expect(pickTarget(id, tower, [a, b])).toBe(a);
      expect(pickTarget(id, tower, [b, a])).toBe(b);
    }
  });

  it('compares with a negative result meaning a is preferred', () => {
    expect(compareTargets('strong', tower)(strong, first)).toBeLessThan(0);
    expect(compareTargets('strong', tower)(first, strong)).toBeGreaterThan(0);
  });
});
