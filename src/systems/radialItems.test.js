import { describe, it, expect } from 'vitest';
import { buildItems, ringItems, ringHub, unlockMapNumber, previewRadius } from './radialItems.js';
import { TOWER_DEFS, sellRefund } from '../data/towers.js';
import { MAPS } from '../data/maps.js';
import { RING_ANGLES, buildAngles } from '../data/radial.js';
import { TARGET_MODES } from '../data/targeting.js';

const types = Object.keys(TOWER_DEFS);
const tower = (type, level, branch = null, totalCost = TOWER_DEFS[type].cost) => ({
  type, level, branch, totalCost, damage: 12, range: 120,
  soldierStats: { count: 3, hp: 25, damage: 35 },
});
const mapWith = (maxTierAllowed) => ({ maxTierAllowed });
const byId = (items, id) => items.find(i => i.id === id);

describe('unlockMapNumber', () => {
  it('is the 1-based index of the first map whose cap reaches the tier (derived from MAPS)', () => {
    for (const tier of [2, 3, 4]) {
      expect(unlockMapNumber(tier, MAPS)).toBe(MAPS.findIndex(m => m.maxTierAllowed >= tier) + 1);
    }
  });
  it('matches the spec examples on the shipped data (T3 -> Map 3, T4 -> Map 5)', () => {
    expect(unlockMapNumber(3, MAPS)).toBe(3);
    expect(unlockMapNumber(4, MAPS)).toBe(5);
  });
  it('follows the maps passed in, not the shipped data', () => {
    expect(unlockMapNumber(4, [{ maxTierAllowed: 2 }, { maxTierAllowed: 4 }])).toBe(2);
  });
  it('is null when no map reaches the tier', () => {
    expect(unlockMapNumber(4, [{ maxTierAllowed: 2 }])).toBeNull();
  });
});

describe('buildItems', () => {
  it('has one item per tower def, in def order, on the build angles', () => {
    const items = buildItems({ towerDefs: TOWER_DEFS, gold: 0 });
    expect(items.map(i => i.id)).toEqual(types.map(t => `build:${t}`));
    expect(items.map(i => i.slot)).toEqual(buildAngles(types.length));
  });
  it('carries cost, label, icon and an aria label naming tower and gold', () => {
    const i = byId(buildItems({ towerDefs: TOWER_DEFS, gold: 999 }), 'build:archer');
    expect(i).toMatchObject({ cost: TOWER_DEFS.archer.cost, label: `${TOWER_DEFS.archer.cost}g`, icon: TOWER_DEFS.archer.icon, variant: 'currency', state: 'ready', towerType: 'archer' });
    expect(i.ariaLabel).toBe(`Build Archer, ${TOWER_DEFS.archer.cost} gold`);
  });
  it('is disabled below cost, ready at cost, ready above cost (boundary gold === cost)', () => {
    for (const t of types) {
      const c = TOWER_DEFS[t].cost;
      expect(byId(buildItems({ towerDefs: TOWER_DEFS, gold: c - 1 }), `build:${t}`).state).toBe('disabled');
      expect(byId(buildItems({ towerDefs: TOWER_DEFS, gold: c }), `build:${t}`).state).toBe('ready');
      expect(byId(buildItems({ towerDefs: TOWER_DEFS, gold: c + 1 }), `build:${t}`).state).toBe('ready');
    }
  });
  it('is all disabled at zero gold', () => {
    expect(buildItems({ towerDefs: TOWER_DEFS, gold: 0 }).every(i => i.state === 'disabled')).toBe(true);
  });
  it('prices with the cost multiplier the placement manager applies', () => {
    const i = byId(buildItems({ towerDefs: TOWER_DEFS, gold: 1000, costMult: 0.5 }), 'build:archer');
    expect(i.cost).toBe(Math.round(TOWER_DEFS.archer.cost * 0.5));
  });
});

describe('ringItems', () => {
  const ring = (t, gold, cap) => ringItems({ tower: t, towerDefs: TOWER_DEFS, map: mapWith(cap), maps: MAPS, gold });

  for (const type of types) {
    const def = TOWER_DEFS[type];
    for (const cap of [2, 3, 4]) {
      for (const level of [1, 2]) {
        const next = level + 1;
        const cost = def[`tier${next}`].cost;
        const allowed = next <= cap;
        it(`${type} L${level} cap ${cap}: upgrade ${allowed ? 'buyable' : 'locked'}`, () => {
          for (const [gold, expected] of [[cost - 1, 'disabled'], [cost, 'ready'], [cost + 1, 'ready']]) {
            const up = byId(ring(tower(type, level), gold, cap), 'upgrade');
            expect(up.cost).toBe(cost);
            if (allowed) {
              expect(up.state).toBe(expected);
              // Spec "Items per ring": a glyph + cost on the face, like build items;
              // the tier name goes to the item peek, so the face stays readable.
              expect(up).toMatchObject({ icon: '⬆', label: `${cost}g`, name: def[`tier${next}`].label });
            } else {
              expect(up.state).toBe('locked');
              expect(up).toMatchObject({ icon: '🔒', label: `Map ${unlockMapNumber(next, MAPS)}`, name: def[`tier${next}`].label });
            }
          }
        });
      }
      it(`${type} L3 cap ${cap}: branches ${cap >= 4 ? 'buyable' : 'locked'}, no upgrade item`, () => {
        for (const [gold, expected] of [[def.tier4A.cost - 1, 'disabled'], [def.tier4A.cost, 'ready'], [def.tier4A.cost + 1, 'ready']]) {
          const items = ring(tower(type, 3), gold, cap);
          expect(byId(items, 'upgrade')).toBeUndefined();
          for (const b of ['A', 'B']) {
            const it4 = byId(items, `branch${b}`);
            expect(it4.cost).toBe(def[`tier4${b}`].cost);
            if (cap >= 4) {
              expect(it4.state).toBe(expected);
              expect(it4).toMatchObject({ icon: b, label: `${def[`tier4${b}`].cost}g`, name: def[`tier4${b}`].label });
              expect(it4.slot).toBe(RING_ANGLES[`branch${b}`]);
            } else {
              expect(it4.state).toBe('locked');
              expect(it4).toMatchObject({ icon: '🔒', label: `Map ${unlockMapNumber(4, MAPS)}`, name: def[`tier4${b}`].label });
            }
          }
        }
      });
      it(`${type} L4 cap ${cap}: MAX and maxed`, () => {
        const items = ring(tower(type, 4, 'A'), 9999, cap);
        expect(byId(items, 'upgrade')).toMatchObject({ label: 'MAX', state: 'maxed', cost: null });
        expect(byId(items, 'branchA')).toBeUndefined();
      });
    }

    it(`${type}: sell refund is the shared sellRefund, reposition only for barracks`, () => {
      const t = tower(type, 2, null, 137);
      const items = ring(t, 0, 4);
      expect(byId(items, 'sell')).toMatchObject({ variant: 'danger', state: 'ready', icon: '💰', label: `+${sellRefund(137)}g`, slot: RING_ANGLES.sell });
      const rep = byId(items, 'reposition');
      if (type === 'barracks') expect(rep).toMatchObject({ variant: 'primary', state: 'ready', icon: '↻', label: 'Move', slot: RING_ANGLES.reposition });
      else expect(rep).toBeUndefined();
    });
  }

  it('barracks T3 on a tier-4 map offers both branches (#44)', () => {
    const items = ring(tower('barracks', 3), 1000, 4);
    expect(byId(items, 'branchA').name).toBe(TOWER_DEFS.barracks.tier4A.label);
    expect(byId(items, 'branchB').name).toBe(TOWER_DEFS.barracks.tier4B.label);
  });
  describe('barracks Rally item (#48 R1)', () => {
    const order = (items) => items.map(i => i.id);
    for (const [level, branch] of [[1, null], [3, null], [4, 'A']]) {
      it(`barracks L${level}${branch ? branch : ''} has the exact rally item between upgrade/branches and sell`, () => {
        const items = ring(tower('barracks', level, branch), 1000, 4);
        expect(byId(items, 'rally')).toEqual({
          id: 'rally', slot: RING_ANGLES.rally, icon: '⚑', label: 'Rally', cost: null,
          variant: 'primary', state: 'ready', ariaLabel: `Rally ${TOWER_DEFS.barracks.name} soldiers`,
        });
        const ids = order(items);
        const last = Math.max(...ids.map((id, i) => (id === 'upgrade' || id.startsWith('branch') ? i : -1)));
        expect(ids.indexOf('rally')).toBeGreaterThan(last);
        expect(ids.indexOf('rally')).toBe(ids.indexOf('sell') - 1);
      });
    }
    it('an unbranched L3 ring is reposition, A, B, rally, sell', () => {
      expect(order(ring(tower('barracks', 3), 1000, 4))).toEqual(['reposition', 'branchA', 'branchB', 'rally', 'sell']);
    });
    for (const type of types.filter(t => t !== 'barracks')) {
      it(`${type} ring has no rally`, () => {
        expect(byId(ring(tower(type, 2), 1000, 4), 'rally')).toBeUndefined();
      });
    }
  });
  it('every item has the documented fields', () => {
    for (const i of ring(tower('barracks', 3), 1000, 4)) {
      expect(i).toEqual(expect.objectContaining({ id: expect.any(String), slot: expect.any(Number), label: expect.any(String), variant: expect.stringMatching(/^(currency|danger|primary|neutral)$/), state: expect.stringMatching(/^(ready|disabled|locked|maxed)$/), ariaLabel: expect.any(String) }));
    }
  });
  it('no two items share a slot', () => {
    const slots = ring(tower('barracks', 3), 1000, 4).map(i => i.slot);
    expect(new Set(slots).size).toBe(slots.length);
  });
  it('uses the passed maps for the lock number', () => {
    const up = ringItems({ tower: tower('archer', 1), towerDefs: TOWER_DEFS, map: mapWith(1), maps: [{ maxTierAllowed: 1 }, { maxTierAllowed: 2 }], gold: 999 }).find(i => i.id === 'upgrade');
    expect(up.label).toBe('Map 2');
  });
});

describe('ringItems target item (#100)', () => {
  const ring = (t, towerDefs = TOWER_DEFS) => ringItems({ tower: t, towerDefs, map: mapWith(4), maps: MAPS, gold: 0 });
  const firing = types.filter(t => TOWER_DEFS[t].fireRate > 0);
  const STATES = [[1, null], [3, null], [4, 'A']];

  it('covers the five firing towers', () => {
    expect(firing).toHaveLength(5);
  });

  for (const type of firing) {
    for (const [level, branch] of STATES) {
      it(`${type} L${level}${branch ?? ''}: first in the ring, free and ready, on its own slot`, () => {
        const items = ring(tower(type, level, branch));
        expect(items[0]).toMatchObject({
          id: 'target', slot: RING_ANGLES.target, icon: '◎', cost: null, variant: 'primary', state: 'ready',
        });
        const slots = items.map(i => i.slot);
        expect(slots.every(Number.isFinite)).toBe(true);
        expect(new Set(slots).size).toBe(slots.length);
      });
    }
  }

  for (const [level, branch] of STATES) {
    it(`barracks L${level}${branch ?? ''} has no target item`, () => {
      expect(byId(ring(tower('barracks', level, branch)), 'target')).toBeUndefined();
    });
  }

  it('captions the current mode and says what a tap changes it to', () => {
    TARGET_MODES.forEach((mode, i) => {
      const next = TARGET_MODES[(i + 1) % TARGET_MODES.length];
      const item = byId(ring({ ...tower('archer', 1), targetMode: mode.id }), 'target');
      expect(item.label).toBe(mode.label);
      expect(item.ariaLabel).toBe(`${TOWER_DEFS.archer.name} targets ${mode.id} enemy. Change to ${next.id}`);
    });
  });

  // Live fire rate is modified by buffs and stuns; the item must not blink out with it.
  it('is gated on the tower def, not the live fire rate', () => {
    expect(byId(ring({ ...tower('archer', 1), fireRate: 0 }), 'target')).toBeDefined();
    const inert = { archer: { ...TOWER_DEFS.archer, fireRate: 0 } };
    expect(byId(ring({ ...tower('archer', 1), fireRate: 1 }, inert), 'target')).toBeUndefined();
  });

  it('draws no range preview', () => {
    const item = byId(ring(tower('archer', 1)), 'target');
    expect(previewRadius(item, { rangeMult: 1, currentRange: 120 })).toBeNull();
  });
});

describe('ringHub', () => {
  it('shows tier, damage and range for a firing tower', () => {
    expect(ringHub(tower('archer', 2), TOWER_DEFS)).toEqual(['T2', 'DMG 12', 'RNG 120']);
  });
  it('shows the branch label at tier 4', () => {
    expect(ringHub(tower('archer', 4, 'B'), TOWER_DEFS)[0]).toBe(TOWER_DEFS.archer.tier4B.label);
  });
  it('shows squad size x HP and damage for barracks', () => {
    expect(ringHub(tower('barracks', 1), TOWER_DEFS)).toEqual(['T1', '3× 25HP', 'DMG 35']);
  });
  it('reads the branch label from the defs it is given, like its siblings', () => {
    const defs = { archer: { ...TOWER_DEFS.archer, tier4B: { ...TOWER_DEFS.archer.tier4B, label: 'Test Branch' } } };
    expect(ringHub(tower('archer', 4, 'B'), defs)[0]).toBe('Test Branch');
  });
});

describe('previewRadius', () => {
  const build = byId(buildItems({ towerDefs: TOWER_DEFS, gold: 999 }), 'build:archer');
  it('build item: base range scaled by the range multiplier, rounded like Tower', () => {
    expect(previewRadius(build, { rangeMult: 1.1 })).toBe(Math.round(TOWER_DEFS.archer.range * 1.1));
  });
  it('upgrade whose range differs previews the new range', () => {
    const up = byId(ringItems({ tower: tower('archer', 1), towerDefs: TOWER_DEFS, map: mapWith(4), maps: MAPS, gold: 999 }), 'upgrade');
    expect(previewRadius(up, { rangeMult: 1, currentRange: TOWER_DEFS.archer.range })).toBe(TOWER_DEFS.archer.tier2.range);
  });
  it('is null when the range is unchanged, absent, or the item is not a range item', () => {
    const volley = byId(ringItems({ tower: tower('archer', 3), towerDefs: TOWER_DEFS, map: mapWith(4), maps: MAPS, gold: 999 }), 'branchA');
    expect(previewRadius(volley, { rangeMult: 1, currentRange: 150 })).toBeNull();
    const up = byId(ringItems({ tower: tower('archer', 1), towerDefs: TOWER_DEFS, map: mapWith(4), maps: MAPS, gold: 999 }), 'upgrade');
    expect(previewRadius(up, { rangeMult: 1, currentRange: TOWER_DEFS.archer.tier2.range })).toBeNull();
    const sell = byId(ringItems({ tower: tower('archer', 1), towerDefs: TOWER_DEFS, map: mapWith(4), maps: MAPS, gold: 999 }), 'sell');
    expect(previewRadius(sell, { rangeMult: 1, currentRange: 120 })).toBeNull();
  });
});
