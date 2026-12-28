import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { UNIT_ART } from './unitArt.js';
import { HERO_ORDER } from './heroes.js';
import { TIER_SCALE } from './tierLooks.js';
import { SPRITE_2X } from './sprite2x.js';
import { mirrorHeading } from '../systems/spriteHeading.js';

const looksOf = e => [e, ...Object.values(e.variants ?? {})];
const rowsOf = e => [...Array(e.directions).keys()].filter(r => e.directions === 3 || !mirrorHeading(r, e.directions).flip);
const find = (category, type = 'default') => UNIT_ART.find(e => e.category === category && e.type === type);
const pixels = (e, name) => JSON.parse(readFileSync(`public/${e.atlas.path.replace('.png', '.json')}`, 'utf8')).frames[name].spriteSourceSize;

it('covers every hero, every soldier tier and the sentry', () => {
  expect(UNIT_ART.filter(e => e.category === 'hero').map(e => e.type).sort()).toEqual([...HERO_ORDER].sort());
  expect(['t1', ...Object.keys(find('soldier').variants)].sort()).toEqual(Object.keys(TIER_SCALE.soldier).sort());
  expect(find('sentry')).toBeDefined();
});

describe.each([['1x', ''], ['2x', '@2x']])('atlases at %s', (_n, suffix) => {
  it.each(UNIT_ART.map(e => [e.atlas.key, e]))('%s holds exactly the frames the game asks for', (_k, e) => {
    const want = looksOf(e).flatMap(l => Object.values(l.states)
      .flatMap(d => rowsOf(e).flatMap(r => [...Array(d.frames).keys()].map(i => `${d.atlasPrefix}_${r}_${i}`))));
    const { frames, meta } = JSON.parse(readFileSync(`public/${e.atlas.path.replace('.png', `${suffix}.json`)}`, 'utf8'));
    expect(Object.keys(frames).sort()).toEqual(want.sort());
    const png = readFileSync(`public/${e.atlas.path.replace('.png', `${suffix}.png`)}`);
    expect(meta.size).toEqual({ w: png.readUInt32BE(16), h: png.readUInt32BE(20) });
  });
});

it('lists every atlas as shipping at 2x', () => {
  for (const e of UNIT_ART) expect(SPRITE_2X.has(e.atlas.path), e.atlas.path).toBe(true);
});

// A squad must never be mistaken for the hero (R24), measured on the drawn pixels.
it('a soldier at every tier is drawn shorter than every hero', () => {
  const heroes = UNIT_ART.filter(e => e.category === 'hero').map(e => pixels(e, 't1_idle_1_0').h);
  const soldiers = Object.keys(TIER_SCALE.soldier).map(t => pixels(find('soldier'), `${t}_idle_1_0`).h);
  expect(Math.max(...soldiers)).toBeLessThan(Math.min(...heroes));
});

it('everyone stands with their feet on their ground line', () => {
  for (const e of UNIT_ART) {
    const row = e.directions === 3 ? 1 : 0;
    const { y, h } = pixels(e, `t1_idle_${row}_0`);
    const feet = y + h - e.anchor.y * 160; // relative to the entity; the front boot reaches past the line
    expect(Math.abs(feet - e.ground.footY), e.atlas.key).toBeLessThanOrEqual(12);
  }
});
