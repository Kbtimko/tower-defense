import { TOWER_DEFS } from '../data/towers.js';
import { describe, it, expect } from 'vitest';
import { spriteAssets, requiredAssets } from './assetManifest.js';

describe('spriteAssets', () => {
  const manifest = [{
    category: 'tower', type: 'archer',
    states: { idle: { path: 'assets/sprites/a.png', frameWidth: 64, frameHeight: 64, frames: 4 } },
    variants: {
      t4a: { states: { idle: { path: 'assets/sprites/a-t4a.png', frameWidth: 64, frameHeight: 64, frames: 4 } } },
    },
  }];

  it('keeps base states optional and requires every declared variant file', () => {
    const out = spriteAssets(manifest);
    expect(out).toHaveLength(2);
    expect(out[0]).toMatchObject({ id: 'tower/archer idle', required: false });
    expect(out[1]).toMatchObject({
      kind: 'sprite',
      id: 'tower/archer idle t4a',
      path: 'public/assets/sprites/a-t4a.png',
      url: 'assets/sprites/a-t4a.png',
      required: true,
      key: 'sprite-tower-archer-idle-t4a',
      frames: 4,
      expected: { width: 256, height: 64 },
    });
  });

  it('adds nothing for entries without variants', () => {
    expect(spriteAssets([{ ...manifest[0], variants: undefined }])).toHaveLength(1);
  });
});

describe('Blender art', () => {
  const sprites = requiredAssets().filter(a => a.kind === 'sprite');
  it('requires each tower atlas and the one shared platform, at 1x and 2x', () => {
    const towers = sprites.filter(a => a.path.includes('/towers/'));
    expect(towers.every(a => a.required)).toBe(true);
    expect(towers.filter(a => a.url.includes('/platform'))).toHaveLength(2);
    expect(towers.filter(a => a.atlas)).toHaveLength(2 * Object.keys(TOWER_DEFS).length);
    expect(towers).toHaveLength(2 + 2 * Object.keys(TOWER_DEFS).length);
  });
  it('never lists a file it has no path for', () => {
    expect(sprites.filter(a => a.path.includes('undefined'))).toEqual([]);
  });
  it('sizes a direction sheet by its rows', () => {
    expect(sprites.find(a => a.id === 'enemy/brute move').expected).toEqual({ width: 960, height: 288 });
  });
});

describe('2x sprite sheets', () => {
  const sprites = () => requiredAssets().filter(a => a.kind === 'sprite');

  it('lists each @2x sheet at twice its 1x size', () => {
    const one = sprites().find(a => a.id === 'enemy/brute move');
    const two = sprites().find(a => a.path === one.path.replace('.png', '@2x.png'));
    expect(two).toBeDefined();
    expect(two.expected).toEqual({ width: one.expected.width * 2, height: one.expected.height * 2 });
    expect(two.url).toBe(one.url.replace('.png', '@2x.png'));
  });

  it('every flat brute sheet has @2x rows at twice its 1x size', () => {
    const brute = sprites().filter(a => a.id.startsWith('enemy/brute') && !a.path.includes('@2x'));
    expect(brute.length).toBeGreaterThan(0);
    for (const one of brute) {
      const two = sprites().find(a => a.path === one.path.replace('.png', '@2x.png'));
      expect(two, one.path).toBeDefined();
      expect(two.expected).toEqual({ width: one.expected.width * 2, height: one.expected.height * 2 });
    }
  });
});

describe('requiredAssets', () => {
  it('includes the sprite records', () => {
    expect(requiredAssets().filter(a => a.kind === 'sprite').length).toBeGreaterThan(0);
  });
});
