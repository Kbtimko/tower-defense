import { describe, it, expect } from 'vitest';
import { resultsProblems, bannerLowerEdge, tallCompositionProblems } from './resultsLayout.js';

const R = (left, top, right, bottom) => ({ left, top, right, bottom, width: right - left, height: bottom - top });

const fixture = (over = {}) => ({
  result: 'victory',
  mapRect: R(0, 0, 800, 400),
  bannerBox: R(200, 10, 600, 70),
  skewDeg: 5,
  kicker: R(240, 0, 520, 9),
  bannerText: R(220, 20, 580, 60),
  bannerTextScroll: { scrollWidth: 300, clientWidth: 360 },
  stars: R(300, 100, 500, 150),
  chips: [R(40, 170, 180, 230), R(200, 170, 340, 230), R(360, 170, 500, 230), R(520, 170, 660, 230)],
  newBest: [R(40, 160, 100, 172)],
  caption: R(40, 245, 760, 315),
  captionScroll: { scrollHeight: 70, clientHeight: 70 },
  actions: R(40, 330, 760, 390),
  buttons: [{ name: 'next', rect: R(40, 330, 300, 390), visible: true }],
  fonts: [{ name: 'chip', px: 12 }],
  minTouchPx: 44,
  ...over,
});

describe('bannerLowerEdge', () => {
  const box = R(200, 10, 600, 70);
  it('returns box.bottom at the horizontal centre', () => {
    expect(bannerLowerEdge(box, 5)(400)).toBeCloseTo(70);
  });
  it('drops by tan(skew) * (cx - left) at the left edge', () => {
    expect(bannerLowerEdge(box, 5)(200)).toBeCloseTo(70 + Math.tan(5 * Math.PI / 180) * 200);
  });
  it('rises on the right edge', () => {
    expect(bannerLowerEdge(box, 5)(600)).toBeCloseTo(70 - Math.tan(5 * Math.PI / 180) * 200);
  });
});

describe('resultsProblems', () => {
  it('passes the good fixture', () => {
    expect(resultsProblems(fixture())).toEqual([]);
  });
  it('passes a defeat (stars null)', () => {
    expect(resultsProblems(fixture({ result: 'defeat', stars: null }))).toEqual([]);
  });
  // A broken selector measures null; skipping nulls would pass it vacuously.
  it.each([
    ['bannerBox', { bannerBox: null }],
    ['kicker', { kicker: null }],
    ['bannerText', { bannerText: null }],
    ['stars', { stars: null }],
    ['chips', { chips: [] }],
    ['chips[1]', { chips: [R(40, 170, 180, 230), null] }],
    ['newBest[0]', { newBest: [null] }],
    ['caption', { caption: null }],
    ['actions', { actions: null }],
    ['button #results-next', { buttons: [{ name: '#results-next', rect: null, visible: true }] }],
  ])('flags a missing %s', (name, over) => {
    expect(resultsProblems(fixture(over))).toContain(`${name} missing`);
  });
  it('requires stars on a victory only', () => {
    expect(resultsProblems(fixture({ result: 'defeat', stars: null })).join()).not.toMatch(/missing/);
  });
  it('flags a kicker outside the map', () => {
    expect(resultsProblems(fixture({ kicker: R(240, 0, 830, 9) })).join()).toMatch(/kicker outside map/);
  });
  it('flags a rect outside the map', () => {
    expect(resultsProblems(fixture({ caption: R(40, 245, 900, 315) })).join()).toMatch(/caption outside map/);
    expect(resultsProblems(fixture({ bannerText: R(220, -20, 580, 60) })).join()).toMatch(/bannerText outside map/);
    expect(resultsProblems(fixture({ newBest: [R(40, 160, 100, 172), R(0, 0, 900, 5)] })).join()).toMatch(/newBest\[1\] outside map/);
  });
  it('flags a visible button outside the map but ignores a hidden one', () => {
    const off = R(700, 330, 900, 390);
    expect(resultsProblems(fixture({ buttons: [{ name: 'map', rect: off, visible: true }] })).join()).toMatch(/button map outside map/);
    expect(resultsProblems(fixture({ buttons: [{ name: 'map', rect: off, visible: false }] }))).toEqual([]);
  });
  it('flags banner text overflow', () => {
    expect(resultsProblems(fixture({ bannerTextScroll: { scrollWidth: 400, clientWidth: 360 } })).join()).toMatch(/banner text overflows/);
    expect(resultsProblems(fixture({ bannerTextScroll: { scrollWidth: 361, clientWidth: 360 } }))).toEqual([]);
  });
  it('flags caption overflow', () => {
    expect(resultsProblems(fixture({ captionScroll: { scrollHeight: 90, clientHeight: 70 } })).join()).toMatch(/caption overflows/);
  });
  it.each([
    ['stars/chips', { stars: R(300, 100, 500, 200) }, /stars overlaps chip \d/],
    ['chips/caption', { caption: R(40, 220, 760, 315) }, /chip \d overlaps caption/],
    ['chips/actions', { actions: R(40, 215, 760, 390), caption: R(40, 240, 760, 250) }, /chip \d overlaps actions/],
    ['caption/actions', { actions: R(40, 300, 760, 390) }, /caption overlaps actions/],
    ['stars/actions', { actions: R(40, 120, 760, 390), chips: [] }, /stars overlaps actions/],
    ['chip/chip', { chips: [R(40, 170, 180, 230), R(150, 170, 340, 230)] }, /chip 0 overlaps chip 1/],
  ])('flags overlap %s', (_n, over, re) => {
    expect(resultsProblems(fixture(over)).join()).toMatch(re);
  });
  it('tolerates a 1px touch between neighbours', () => {
    expect(resultsProblems(fixture({ caption: R(40, 229, 760, 315), actions: R(40, 314, 760, 390) }))).toEqual([]);
  });
  it('flags a banner collision by the slanted edge (left side drops lower)', () => {
    // Left edge of the box: edge y = 70 + tan5 * 200 ~ 87.5, so top 80 collides there.
    const stars = R(205, 80, 300, 140);
    expect(resultsProblems(fixture({ stars, chips: [] })).join()).toMatch(/stars collides with banner/);
  });
  it('passes a rect in the bounding-box right corner but under the slanted edge', () => {
    // Right edge y ~ 52.5; bounding-box bottom is 70. Top 60 is inside the bbox yet below the edge.
    const stars = R(560, 60, 600, 100);
    expect(resultsProblems(fixture({ stars, actions: R(40, 330, 760, 390) }))).toEqual([]);
  });
  it('ignores a rect that does not overlap the banner horizontally', () => {
    expect(resultsProblems(fixture({ stars: R(10, 20, 100, 60) }))).toEqual([]);
  });
  it('flags a small visible button, not a small hidden one', () => {
    const small = R(40, 330, 80, 360);
    expect(resultsProblems(fixture({ buttons: [{ name: 'next', rect: small, visible: true }] })).join()).toMatch(/next too small 40x30/);
    expect(resultsProblems(fixture({ buttons: [{ name: 'next', rect: small, visible: false }] }))).toEqual([]);
  });
  it('flags a font under 11px', () => {
    expect(resultsProblems(fixture({ fonts: [{ name: 'chip', px: 10 }] })).join()).toMatch(/chip font-size 10px < 11px/);
    expect(resultsProblems(fixture({ fonts: [{ name: 'chip', px: 11 }] }))).toEqual([]);
  });
});

describe('tallCompositionProblems', () => {
  const tall = (over = {}) => ({ result: 'victory', actionsColumn: 'actions', starsOffset: 0, chipsOffset: 0, ...over });

  it('passes a centred tall victory, and ±2 px either side (inclusive)', () => {
    expect(tallCompositionProblems(tall())).toEqual([]);
    expect(tallCompositionProblems(tall({ starsOffset: 2, chipsOffset: -2 }))).toEqual([]);
  });

  it('passes a centred tall defeat without stars', () => {
    expect(tallCompositionProblems(tall({ result: 'defeat', starsOffset: null }))).toEqual([]);
  });

  it('ignores the stars offset on a defeat, whatever it measures', () => {
    expect(tallCompositionProblems(tall({ result: 'defeat', starsOffset: 40 }))).toEqual([]);
  });

  it('flags a chip row 3 px off (just past the tolerance)', () => {
    const p = tallCompositionProblems(tall({ chipsOffset: 3 }));
    expect(p).toHaveLength(1);
    expect(p[0]).toMatch(/chip row is 3 px off/);
  });

  it('flags the short tier on either result', () => {
    for (const result of ['victory', 'defeat']) {
      const p = tallCompositionProblems(tall({ result, actionsColumn: '2' }));
      expect(p, result).toHaveLength(1);
      expect(p[0], result).toMatch(/own column/);
    }
  });

  it('flags victory stars that are missing or off-centre', () => {
    expect(tallCompositionProblems(tall({ starsOffset: null }))).toEqual(['results: the stars row is missing']);
    const p = tallCompositionProblems(tall({ starsOffset: 3 }));
    expect(p).toHaveLength(1);
    expect(p[0]).toMatch(/stars row is 3 px off/);
  });

  it('flags a chip row that is missing or off-centre, on either result', () => {
    for (const result of ['victory', 'defeat']) {
      const extra = result === 'defeat' ? { starsOffset: null } : {};
      expect(tallCompositionProblems(tall({ result, ...extra, chipsOffset: null })), result).toEqual(['results: the chip row is missing']);
      const p = tallCompositionProblems(tall({ result, ...extra, chipsOffset: -7 }));
      expect(p, result).toHaveLength(1);
      expect(p[0], result).toMatch(/chip row is -7 px off/);
    }
  });
});
