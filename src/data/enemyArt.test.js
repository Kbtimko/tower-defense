// @vitest-environment node
// (sharp needs real node buffers.)
import { it, expect, describe } from 'vitest';
import { readFileSync } from 'node:fs';
import sharp from 'sharp';
import { ENEMY_ART } from './enemyArt.js';
import { ENEMY_DEFS } from './enemies.js';
import { getSpriteConfig, SPRITE_MANIFEST } from './sprites.js';
import { DEATH_FX } from './fx.js';
import { SPRITE_2X } from './sprite2x.js';
import { hpBarGeometry } from '../systems/hpBar.js';

const json = (e, suffix = '') => JSON.parse(readFileSync(`public/${e.atlas.path.replace('.png', `${suffix}.json`)}`, 'utf8'));
const find = type => ENEMY_ART.find(e => e.type === type);
const box = (type, name) => json(find(type)).frames[name].spriteSourceSize;

it('covers every enemy but the brute, which has its own sheets', () => {
  expect(ENEMY_ART.map(e => e.type).sort()).toEqual(Object.keys(ENEMY_DEFS).filter(t => t !== 'brute').sort());
  expect(getSpriteConfig('enemy', 'brute').directions).toBe(3);
});

describe.each([['1x', ''], ['2x', '@2x']])('atlases at %s', (_n, suffix) => {
  it.each(ENEMY_ART.map(e => [e.type, e]))('%s holds exactly the frames the game asks for', (_t, e) => {
    const states = [e, ...Object.values(e.variants ?? {})].flatMap(look => Object.values(look.states));
    const want = [...new Set(states.flatMap(d => [...Array(d.directions ?? e.directions).keys()]
      .flatMap(r => [...Array(d.frames).keys()].map(i => `${d.atlasPrefix}_${r}_${i}`))))];
    const { frames, meta } = json(e, suffix);
    expect(Object.keys(frames).sort()).toEqual(want.sort());
    const png = readFileSync(`public/${e.atlas.path.replace('.png', `${suffix}.png`)}`);
    expect(meta.size).toEqual({ w: png.readUInt32BE(16), h: png.readUInt32BE(20) });
  });
});

it('lists every atlas as shipping at 2x', () => {
  for (const e of ENEMY_ART) expect(SPRITE_2X.has(e.atlas.path), e.type).toBe(true);
});

it('attacks if it can be blocked: every ground enemy, no flyer', () => {
  for (const e of ENEMY_ART) expect(Boolean(e.states.attack), e.type).toBe(!ENEMY_DEFS[e.type].flying);
});

// Threat reads as size (art bible section 4), measured on the drawn pixels from the side.
it('is drawn at the art bible size, within 15%', () => {
  const target = { skitter: 38, drone: 44, phantom: 46, colossus: 72, titan: 104, overmind: 154 };
  const size = Object.fromEntries(Object.keys(target).map(t => {
    const { w, h } = box(t, 't1_move_0_0');
    return [t, Math.max(w, h)];
  }));
  for (const t of Object.keys(target)) expect(Math.abs(size[t] - target[t]) / target[t], `${t} ${size[t]}`).toBeLessThanOrEqual(0.15);
  const brute = getSpriteConfig('enemy', 'brute').body.width; // art bible target 54
  expect(size.skitter).toBeLessThan(size.drone);
  expect(size.drone).toBeLessThan(54);
  expect(brute).toBeLessThan(size.colossus);
  expect(size.colossus).toBeLessThan(size.titan);
  expect(size.titan).toBeLessThan(size.overmind);
});

it('the HP bar clears the walking body from the side and front', () => {
  for (const e of ENEMY_ART) {
    const { top } = hpBarGeometry(ENEMY_DEFS[e.type].radius, e.body.width, e.body.height);
    for (const r of [0, 1]) for (let i = 0; i < e.states.move.frames; i++) {
      const head = box(e.type, `t1_move_${r}_${i}`).y - e.anchor.y * e.states.move.frameHeight; // relative to the entity
      expect(top, `${e.type} view ${r} frame ${i}`).toBeLessThan(head);
    }
  }
});

it('walks one stride per cycle at its own speed', () => {
  const { frames, frameRate } = find('titan').states.move;
  expect(ENEMY_DEFS.titan.speed * frames / frameRate).toBeCloseTo(25.6, 6); // px, from hive.py
});

describe('the Overmind', () => {
  const { states, variants } = find('overmind'), { phases } = ENEMY_DEFS.overmind.boss;
  const ms = d => 1000 * d.frames / d.frameRate + d.linger;
  it('has a look for every phase after the first', () => {
    expect(Object.keys(variants)).toEqual(phases.slice(1).map((_, i) => `t${i + 2}`));
  });
  it('walks as fast as each phase moves her', () => {
    const pace = [states, variants.t2.states, variants.t3.states].map(s => s.move.frameRate / states.move.frameRate);
    phases.forEach((p, i) => expect(pace[i], `phase ${i}`).toBeCloseTo(p.speedMult ?? 1, 6));
  });
  it('holds the hatch and the break for as long as she stands still', () => {
    expect(ms(states.hatch)).toBeCloseTo(1000 * phases[0].hatch.hold, 6);
    expect(ms(states.shatter)).toBeCloseTo(1000 * phases[1].hold, 6);
  });
  it('is still falling when the last blast goes off', () => {
    expect(ms(states.death)).toBeGreaterThan(Math.max(...DEATH_FX.overmind.map(s => s.delay)));
  });
});

it('a corpse dissolves over its last two frames', async () => {
  for (const e of ENEMY_ART) {
    const opacity = [];
    const { atlasPrefix, frames } = e.states.death;
    for (const i of [frames - 3, frames - 2, frames - 1]) {
      const { x, y, w, h } = json(e).frames[`${atlasPrefix}_0_${i}`].frame;
      const px = await sharp(`public/${e.atlas.path}`).ensureAlpha().extract({ left: x, top: y, width: w, height: h }).raw().toBuffer();
      opacity.push(Math.max(...px.filter((_, k) => k % 4 === 3)) / 255);
    }
    expect(opacity[0], e.type).toBeGreaterThan(0.95);
    // Packed at 0.66 and 0.33; palette compression moves each by a few hundredths.
    expect(opacity[1], e.type).toBeLessThan(0.8);
    expect(opacity[2], e.type).toBeLessThan(0.5);
  }
});

describe('attack hit frames', () => {
  const swingers = SPRITE_MANIFEST.filter(e => ['hero', 'soldier', 'enemy'].includes(e.category) && e.states.attack);
  it('every melee attack names a hit frame inside its own animation, after a wind-up', () => {
    expect(swingers.length).toBeGreaterThan(9);
    for (const e of swingers) {
      for (const { attack } of [e.states, ...Object.values(e.variants ?? {}).map(v => v.states)]) {
        expect(attack.hit, e.type).toBeGreaterThan(0);
        expect(attack.hit, e.type).toBeLessThan(attack.frames);
      }
    }
  });
  it('the titan is still on the ground when the last blast of its death goes off', () => {
    const { frames, frameRate } = SPRITE_MANIFEST.find(e => e.type === 'titan').states.death;
    expect(1000 * frames / frameRate).toBeGreaterThan(Math.max(...DEATH_FX.boss.map(s => s.delay)));
  });
});
