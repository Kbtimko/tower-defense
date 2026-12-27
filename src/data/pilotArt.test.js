import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { PILOT_SPRITES, pilotArtOn, withPilotMap, withPilotSprites } from './pilotArt.js';
import { MAPS } from './maps.js';
import { SPRITE_MANIFEST } from './sprites.js';
import { PathManager } from '../systems/PathManager.js';
import { backgroundUrl } from '../systems/backgroundAsset.js';
import { BACKGROUND_VARIANTS } from './backgroundAssets.js';

const map = withPilotMap(MAPS[0], true);

describe('pilot switch', () => {
  it('is on only for ?art=new or ART=new', () => {
    expect(pilotArtOn('', {})).toBe(false);
    expect(pilotArtOn('?art=old', {})).toBe(false);
    expect(pilotArtOn('?debug=1&art=new', {})).toBe(true);
    expect(pilotArtOn('', { ART: 'new' })).toBe(true);
  });
  it('off: the shipped map and manifest come back untouched', () => {
    expect(withPilotMap(MAPS[0], false)).toBe(MAPS[0]);
    expect(withPilotSprites(SPRITE_MANIFEST, false)).toBe(SPRITE_MANIFEST);
  });
  it('on: swaps the brute and cannon, and leaves the mender on the old brute sheets', () => {
    const on = withPilotSprites(SPRITE_MANIFEST, true);
    const find = t => on.find(e => e.type === t);
    expect(on).toHaveLength(SPRITE_MANIFEST.length);
    expect(find('brute').directions).toBe(3);
    expect(find('cannon').directions).toBe(16);
    expect(find('mender').states.move.path).toContain('enemies/brute_move');
  });
});

// PNG width and height sit at bytes 16 and 20.
const size = p => { const b = readFileSync(p); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };
const pilotDefs = PILOT_SPRITES.flatMap(e => [e, ...Object.values(e.variants ?? {})])
  .flatMap(c => Object.values(c.states)).filter(d => d.path.includes('/pilot/'));

it('every pilot sheet is exactly rows x frames cells, at 1x and 2x', () => {
  expect(pilotDefs).toHaveLength(9);
  for (const d of pilotDefs) {
    const want = [d.frames * d.frameWidth, d.rows * d.frameHeight];
    expect(size(`public/${d.path}`), d.path).toEqual(want);
    expect(size(`public/${d.path.replace('.png', '@2x.png')}`), d.path).toEqual(want.map(n => n * 2));
  }
});

describe('pilot map 0 layout', () => {
  const pm = new PathManager(map.waypoints, map.towerSlots, 1280, 720);
  it('has its backdrop on disk', () => {
    for (const v of BACKGROUND_VARIANTS) expect(existsSync(`public/${backgroundUrl(map.backgroundImage, v)}`)).toBe(true);
  });
  it('keeps the same number of pads as today', () => {
    expect(map.towerSlots).toHaveLength(MAPS[0].towerSlots.length);
  });
  it('no pad touches the road or another pad', () => {
    const ROAD_HALF = 24, PAD_R = 31;
    pm.buildZones.forEach((z, i) => {
      const road = Math.min(...pm.path.map(p => Math.hypot(p.x - z.cx, p.y - z.cy)));
      expect(road, `pad ${i} to road`).toBeGreaterThan(ROAD_HALF + PAD_R - 1);
      pm.buildZones.slice(i + 1).forEach(o => expect(Math.hypot(o.cx - z.cx, o.cy - z.cy)).toBeGreaterThan(2 * PAD_R));
    });
  });
});
