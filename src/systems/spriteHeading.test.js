import { describe, it, expect } from 'vitest';
import { groundAngle, headingRow, mirrorHeading, muzzleOffset, turnAngle, viewFor } from './spriteHeading.js';

const SIN = Math.sin((50 * Math.PI) / 180);

describe('groundAngle + headingRow', () => {
  const row = (dx, dy) => headingRow(groundAngle(dx, dy), 16);
  it('puts right at 0, up at 4, left at 8 and down at 12', () => {
    expect([row(10, 0), row(0, -10), row(-10, 0), row(0, 10)]).toEqual([0, 4, 8, 12]);
  });
  it('undoes the camera squash: a ground diagonal is 45 degrees, not its screen angle', () => {
    expect(groundAngle(10, -10 * SIN)).toBeCloseTo(Math.PI / 4, 6);
  });
  it('wraps just below a full turn back to row 0', () => {
    expect(headingRow(Math.PI * 2 - 0.01, 16)).toBe(0);
  });
});

describe('turnAngle', () => {
  it('goes the short way across zero', () => {
    expect(turnAngle(0.1, Math.PI * 2 - 0.4, 0.2)).toBeCloseTo(Math.PI * 2 - 0.1, 6);
    expect(turnAngle(Math.PI * 2 - 0.1, 0.4, 0.2)).toBeCloseTo(0.1, 6);
  });
  it('lands exactly instead of overshooting', () => {
    expect(turnAngle(1, 1.05, 0.2)).toBe(1.05);
  });
});

describe('viewFor', () => {
  it('mirrors the side view only for leftward travel', () => {
    expect(viewFor(10, 0)).toEqual({ view: 'side', flip: false });
    expect(viewFor(-10, 0)).toEqual({ view: 'side', flip: true });
    expect(viewFor(-1, 10)).toEqual({ view: 'down', flip: false });
    expect(viewFor(-1, -10)).toEqual({ view: 'up', flip: false });
  });
  it('keeps the current view on a diagonal, so it cannot flicker', () => {
    const d = [10, 10 * SIN];
    expect(viewFor(...d, 'side').view).toBe('side');
    expect(viewFor(...d, 'down').view).toBe('down');
  });
});

it('muzzleOffset reaches along the ground and lifts off it', () => {
  const m = { reach: 30, lift: 10 };
  expect(muzzleOffset(0, m).x).toBeCloseTo(30, 6);
  expect(muzzleOffset(0, m).y).toBeCloseTo(-10, 6);
  expect(muzzleOffset(Math.PI / 2, m).y).toBeCloseTo(-30 * SIN - 10, 6);
});

describe('mirrorHeading', () => {
  it('stores the right half and straight up/down, and flips the rest onto it', () => {
    expect([0, 4, 12, 15].map(r => mirrorHeading(r, 16))).toEqual([0, 4, 12, 15].map(row => ({ row, flip: false })));
    expect(mirrorHeading(8, 16)).toEqual({ row: 0, flip: true });
    expect(mirrorHeading(5, 16)).toEqual({ row: 3, flip: true });
    expect(mirrorHeading(11, 16)).toEqual({ row: 13, flip: true });
  });
});
