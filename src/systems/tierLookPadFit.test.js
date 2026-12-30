import { describe, it, expect } from 'vitest';
import { ringCrossing } from './tierLookMath.js';
import { TIER_RING } from '../data/tierLooks.js';
import { MAPS } from '../data/maps.js';
import { TOWER_ART } from '../data/towerArt.js';

const W = 1280, H = 720;

// Every pad pair per map, upper = smaller y (ties: smaller x), per plan ruling P5.
function padPairs(map) {
  const pads = map.towerSlots.map(([nx, ny], i) => ({ i, x: nx * W, y: ny * H }));
  const out = [];
  for (let p = 0; p < pads.length; p++) {
    for (let q = p + 1; q < pads.length; q++) {
      const [upper, lower] = pads[p].y < pads[q].y || (pads[p].y === pads[q].y && pads[p].x <= pads[q].x)
        ? [pads[p], pads[q]] : [pads[q], pads[p]];
      out.push([upper, lower]);
    }
  }
  return out;
}

// Every tower of every tier stands on the same platform image, seen from 50 degrees up.
const { ground } = TOWER_ART[0];
const DECK = { width: ground.width, height: ground.width * Math.sin((50 * Math.PI) / 180) };

describe('tier-look pad fit (R25)', () => {
  it('no two pads are close enough for their platforms to overlap, on any map', () => {
    expect(MAPS.length).toBe(10);
    const clashes = MAPS.flatMap((map) => padPairs(map)
      .filter(([u, l]) => Math.abs(u.x - l.x) < DECK.width && l.y - u.y < DECK.height)
      .map(([u, l]) => `m${map.id} ${u.i}/${l.i}`));
    expect(clashes).toEqual([]);
  });

  it('no T4 rings cross', () => {
    const crossings = MAPS.filter((m) => m.maxTierAllowed === 4).flatMap((map) => padPairs(map)
      .filter(([u, l]) => ringCrossing({ ...u, footY: ground.footY }, { ...l, footY: ground.footY }, TIER_RING))
      .map(([u, l]) => `m${map.id} ${u.i}/${l.i}`));
    expect(crossings).toEqual([]);
  });

  it('no same-row pair crosses at peak breath', () => {
    let minRow = Infinity;
    for (const map of MAPS.filter((m) => m.maxTierAllowed === 4)) {
      for (const [u, l] of padPairs(map)) {
        if (u.y === l.y) minRow = Math.min(minRow, Math.abs(u.x - l.x));
      }
    }
    // Infinity would pass the bound vacuously if no same-row pair were found.
    expect(Number.isFinite(minRow)).toBe(true);
    expect(2 * TIER_RING.rx * TIER_RING.breathe.scale).toBeLessThanOrEqual(minRow);
  });
});
