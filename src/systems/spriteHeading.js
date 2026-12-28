// Which row of a directional sheet to show. Sheets are rendered from a fixed
// camera, so a direction on screen is first un-squashed to a direction on the
// ground. No Phaser import.

// Must match ELEVATION in scripts/blender/lastlight.py.
const CAMERA_SIN = Math.sin((50 * Math.PI) / 180);
const TAU = Math.PI * 2;

// A new axis must lead by this much before the view changes, so a unit walking
// a diagonal does not flicker between its side and front art.
const VIEW_HYSTERESIS = 1.2;

export const VIEW_ROWS = { side: 0, down: 1, up: 2 };

// Ground angle in radians, 0 = screen right, counter-clockwise, in [0, TAU).
export function groundAngle(dx, dy) {
  return (Math.atan2(-dy / CAMERA_SIN, dx) + TAU) % TAU;
}

export function headingRow(angle, count) {
  return Math.round((angle / TAU) * count) % count;
}

// Only headings on the right half are stored; the left half is their mirror image.
export function mirrorHeading(row, count) {
  const flip = row > count / 4 && row < (count * 3) / 4;
  return { row: flip ? (count / 2 - row + count) % count : row, flip };
}

// Turns `from` towards `to` by at most `maxStep`, the short way round.
export function turnAngle(from, to, maxStep) {
  const diff = ((to - from + Math.PI * 3) % TAU) - Math.PI;
  if (Math.abs(diff) <= maxStep) return to;
  return (from + Math.sign(diff) * maxStep + TAU) % TAU;
}

// Side / down / up, with the side art mirrored for leftward travel.
export function viewFor(dx, dy, current = 'side') {
  const across = Math.abs(dx), along = Math.abs(dy) / CAMERA_SIN;
  const bias = current === 'side' ? 1 / VIEW_HYSTERESIS : VIEW_HYSTERESIS;
  if (across >= along * bias) return { view: 'side', flip: dx < 0 };
  return { view: dy > 0 ? 'down' : 'up', flip: false };
}

// Barrel tip relative to the pad centre: `reach` px along the ground, `lift` px up.
export function muzzleOffset(angle, { reach, lift }) {
  return { x: Math.cos(angle) * reach, y: -Math.sin(angle) * reach * CAMERA_SIN - lift };
}
