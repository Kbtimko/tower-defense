import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { TOWER_ART, TOWER_PLATFORM } from './towerArt.js';
import { TOWER_DEFS } from './towers.js';
import { SPRITE_2X } from './sprite2x.js';
import { mirrorHeading } from '../systems/spriteHeading.js';

const LOOKS = ['t1', 't2', 't3', 't4a', 't4b'];
const looks = TOWER_ART.flatMap(e => LOOKS.map(tier => ({ e, tier, look: tier === 't1' ? e : e.variants[tier] })));
// PNG width and height sit at bytes 16 and 20.
const size = p => { const b = readFileSync(p); return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) }; };

it('covers every tower type at all five looks: 30 in all', () => {
  expect(TOWER_ART.map(e => e.type).sort()).toEqual(Object.keys(TOWER_DEFS).sort());
  expect(looks.filter(l => l.look?.states.idle)).toHaveLength(30);
});

it('every tier of every weapon stands on the one platform', () => {
  for (const { e, tier, look } of looks) {
    expect(e.platform, e.type).toBe(TOWER_PLATFORM);
    // A tier that named its own base, ground or scale would no longer sit on the shared one.
    if (tier !== 't1') expect(Object.keys(look).sort(), `${e.type} ${tier}`).toEqual(['muzzle', 'states']);
  }
});

describe.each([['1x', ''], ['2x', '@2x']])('atlases at %s', (_n, suffix) => {
  const read = e => JSON.parse(readFileSync(`public/${e.atlas.path.replace('.png', `${suffix}.json`)}`, 'utf8'));

  it.each(TOWER_ART.map(e => [e.type, e]))('%s: holds exactly the frames the game asks for', (_t, e) => {
    const rows = e.directions
      ? [...Array(e.directions).keys()].filter(r => !mirrorHeading(r, e.directions).flip) : [0];
    const want = LOOKS.flatMap(t => Object.values((t === 't1' ? e : e.variants[t]).states)
      .flatMap(d => rows.flatMap(r => [...Array(d.frames).keys()].map(i => `${d.atlasPrefix}_${r}_${i}`))));
    const { frames, meta } = read(e);
    expect(Object.keys(frames).sort()).toEqual(want.sort());
    const png = size(`public/${e.atlas.path.replace('.png', `${suffix}.png`)}`);
    expect(meta.size).toEqual(png);
    for (const [name, { frame: f }] of Object.entries(frames)) {
      expect(f.x + f.w <= png.w && f.y + f.h <= png.h && f.w > 0 && f.h > 0, name).toBe(true);
    }
  });
});

it('lists every atlas and the platform as shipping at 2x', () => {
  for (const e of TOWER_ART) expect(SPRITE_2X.has(e.atlas.path), e.type).toBe(true);
  expect(SPRITE_2X.has(TOWER_PLATFORM.path)).toBe(true);
});

it('a stronger tier never has a shorter barrel lift than the first', () => {
  for (const { e, tier, look } of looks) {
    if (e.type === 'barracks') expect(look.muzzle).toBeNull();
    else expect(look.muzzle.lift, `${e.type} ${tier}`).toBeGreaterThanOrEqual(e.muzzle.lift);
  }
});
