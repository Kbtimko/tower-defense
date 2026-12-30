import { describe, it, expect, vi } from 'vitest';

const sheet = (frames, rows) => ({ path: 'p.png', frameWidth: 8, frameHeight: 8, frames, frameRate: 10, rows });
const CONFIGS = {
  brute: { directions: 3, scale: 1, body: { width: 30, height: 50 }, states: { move: sheet(10, 3), attack: { ...sheet(9, 3), hit: 5 }, death: sheet(9, 3) } },
  cannon: {
    directions: 16, ownTierSize: true, scale: 1, ground: { footY: 10, width: 20 }, muzzle: { reach: 20, lift: 5 },
    states: { idle: sheet(1, 16), attack: sheet(4, 16) },
    variants: { t4a: { directions: null, ownTierSize: false, muzzle: null, states: { idle: sheet(1), attack: sheet(5) } } },
  },
  turret: {
    directions: 16, scale: 0.5, platform: { key: 'base', path: 'b.png' }, atlas: { key: 'atl', path: 'a.png' },
    states: {
      idle: { atlasPrefix: 't1_idle', frameWidth: 8, frameHeight: 8, frames: 1 },
      attack: { atlasPrefix: 't1_attack', frameWidth: 8, frameHeight: 8, frames: 2, frameRate: 12 },
    },
    variants: { t2: { states: {
      idle: { atlasPrefix: 't2_idle', frameWidth: 8, frameHeight: 8, frames: 1 },
      attack: { atlasPrefix: 't2_attack', frameWidth: 8, frameHeight: 8, frames: 2, frameRate: 12 },
    } } },
  },
  person: {
    directions: 3, scale: 1, ground: { footY: 10, width: 20 }, atlas: { key: 'ppl', path: 'p.png' },
    states: Object.fromEntries(['idle', 'attack', 'death'].map(s => [s, { atlasPrefix: `t1_${s}`, frameWidth: 8, frameHeight: 8, frames: 4, frameRate: 8 }])),
  },
  queen: {
    directions: 3, scale: 1, atlas: { key: 'qn', path: 'q.png' },
    states: {
      move:    { atlasPrefix: 't1_move', frameWidth: 8, frameHeight: 8, frames: 4, frameRate: 8 },
      shatter: { atlasPrefix: 't1_shatter', frameWidth: 8, frameHeight: 8, frames: 3, frameRate: 8, directions: 1, linger: 700 },
    },
    variants: {
      t2: { states: { move: { atlasPrefix: 't2_move', frameWidth: 8, frameHeight: 8, frames: 4, frameRate: 8 } } },
      t3: { tint: 0xff8a78, states: { move: { atlasPrefix: 't2_move', frameWidth: 8, frameHeight: 8, frames: 4, frameRate: 14 } } },
    },
  },
  plain: { scale: 1, states: { move: sheet(4), attack: sheet(4) } },
};
vi.mock('../data/sprites.js', () => ({ getSpriteConfig: (_c, type) => CONFIGS[type] ?? null }));
import { EntitySprite } from './EntitySprite.js';

function make(type) {
  const cfg = CONFIGS[type];
  const keys = [...Object.keys(cfg.states).map(s => `sprite-x-${type}-${s}`),
    ...Object.entries(cfg.variants ?? {}).flatMap(([v, d]) => Object.keys(d.states).map(s => `sprite-x-${type}-${s}-${v}`))];
  const sprite = { flipX: false, anims: { currentFrame: null, stop: vi.fn() }, destroy: vi.fn(), displayWidth: 96, displayHeight: 96, y: 0 };
  for (const m of ['setOrigin', 'setScale', 'on', 'once', 'clearTint', 'setTint', 'setVisible']) sprite[m] = vi.fn(() => sprite);
  sprite.setFlipX = vi.fn(v => { sprite.flipX = v; return sprite; });
  sprite.setTexture = vi.fn(() => sprite);
  sprite.play = vi.fn(() => sprite);
  const created = [];
  const image = { destroy: vi.fn(), setPosition: () => image, setDisplaySize: () => image, setAlpha: () => image, setOrigin: () => image };
  image.setScale = vi.fn(() => image);
  image.setVisible = vi.fn(() => image);
  const images = [];
  const scene = {
    add: { sprite: () => sprite, image: (x, y, key) => { images.push(key); return image; } },
    textures: { exists: () => true },
    anims: { exists: k => created.some(a => a.key === k), create: a => created.push(a), generateFrameNumbers: (t, r) => ({ t, ...r }) },
    game: { registry: { get: () => keys } },
  };
  const layers = [];
  const e = new EntitySprite({ addAt: (o, i) => layers.splice(i, 0, o) }, scene, { category: 'x', type });
  sprite.play.mockClear(); sprite.setTexture.mockClear();
  return { e, sprite, created, image, images, layers };
}
const lastPlay = s => s.play.mock.calls.at(-1)[0];

describe('directional sheets', () => {
  it('cuts one animation per row out of the sheet', () => {
    const { created } = make('brute');
    expect(created.find(a => a.key === 'sprite-x-brute-move#2').frames).toEqual({ t: 'sprite-x-brute-move', start: 20, end: 29 });
  });
  it('turning a corner keeps the stride frame', () => {
    const { e, sprite } = make('brute');
    sprite.anims.currentFrame = { index: 7 };
    e.setHeading(0, 5);
    expect(lastPlay(sprite)).toEqual({ key: 'sprite-x-brute-move#1', startFrame: 6, repeat: -1 });
  });
  it('dies in the direction it was walking', () => {
    const { e, sprite } = make('brute');
    e.setHeading(0, -5); e.playOnce('death');
    expect(lastPlay(sprite).key).toBe('sprite-x-brute-death#2');
  });
  it('setHeading owns the mirror; setFacing cannot flip a front view', () => {
    const { e, sprite } = make('brute');
    e.setHeading(-5, 0); expect(sprite.flipX).toBe(true);
    e.setHeading(0, 5); e.setFacing(-5); expect(sprite.flipX).toBe(false);
  });
  it('endAttack returns a freed unit to its walk, and leaves a walking one alone', () => {
    const { e, sprite } = make('brute');
    e.endAttack(); expect(sprite.play).not.toHaveBeenCalled();
    e.setState('attack'); e.endAttack();
    expect(lastPlay(sprite).key).toBe('sprite-x-brute-move');
  });
  const at = (sprite, frame) => { sprite.anims.currentFrame = { index: frame + 1 }; }; // Phaser counts from one
  it('windUp is the time from the start of the swing to its hit frame', () => {
    expect(make('brute').e.windUp).toBeCloseTo(0.5, 6);
    expect(make('plain').e.windUp).toBe(0);
  });
  it('land cuts to the hit frame unless the swing is already there', () => {
    const { e, sprite } = make('brute');
    e.land();
    expect(lastPlay(sprite)).toEqual({ key: 'sprite-x-brute-attack', startFrame: 5, repeat: 0 });
    for (const [frame, plays] of [[5, 0], [4, 1], [3, 1], [6, 1]]) {
      at(sprite, frame); sprite.play.mockClear(); e.land();
      expect(sprite.play, `frame ${frame}`).toHaveBeenCalledTimes(plays);
    }
  });
  it('takeBlow reports each swing once, on its hit frame', () => {
    const { e, sprite } = make('brute');
    expect(e.takeBlow()).toBe(false); // walking
    e.setState('attack');
    at(sprite, 4); expect(e.takeBlow()).toBe(false);
    at(sprite, 5); expect(e.takeBlow()).toBe(true);
    e.setState('attack'); at(sprite, 6); expect(e.takeBlow()).toBe(false);
    e._onAnimComplete(); e.setState('attack'); at(sprite, 5);
    expect(e.takeBlow()).toBe(true);
  });
  it('lays the HP bar out from the body, not the padded cell', () => {
    expect(make('brute').e.getDisplaySize()).toEqual({ width: 30, height: 50 });
  });
});

describe('turning towers', () => {
  it('turns gradually and shows the idle frame of the new row', () => {
    const { e, sprite } = make('cannon');
    e.turnToward(0, -10, 1, 0.8);
    expect(sprite.setTexture).toHaveBeenLastCalledWith('sprite-x-cannon-idle', 2);
  });
  it('keeps its modelled size when the tier scale grows', () => {
    const { e } = make('cannon');
    e.setTierScale(1.25); expect(e.tierScale()).toBe(1); expect(e.ownTierSize).toBe(true);
  });
  it('a tier without headings stops turning and has no muzzle', () => {
    const { e, sprite } = make('cannon');
    expect(e.muzzleOffset().x).toBeCloseTo(20, 6);
    e.setHeading(0, -10); e.setVariant('t4a'); e.setTierScale(1.4);
    expect(e.turns).toBe(false); expect(e.muzzleOffset()).toBeNull(); expect(e.tierScale()).toBe(1.4);
    e.setState('attack'); expect(lastPlay(sprite).key).toBe('sprite-x-cannon-attack-t4a');
  });
});

it('one-row art ignores headings and still mirrors with setFacing', () => {
  const { e, sprite } = make('plain');
  e.setHeading(0, 5); expect(sprite.play).not.toHaveBeenCalled();
  e.setFacing(-1); expect(sprite.flipX).toBe(true);
});

describe('atlas art on a shared platform', () => {
  it('draws the platform under the weapon, and keeps it through a tier change', () => {
    const { e, sprite, image, images, layers } = make('turret');
    expect(images).toEqual(['base']);
    expect(layers).toEqual([image, sprite]);
    e.setVariant('t2');
    expect(images).toEqual(['base']);
    expect(sprite.setTexture).toHaveBeenLastCalledWith('atl', 't2_idle_0_0');
  });
  it('cuts animations for the stored headings only', () => {
    const attacks = make('turret').created.filter(a => a.key.startsWith('sprite-x-turret-attack'));
    expect(attacks).toHaveLength(9);
    expect(attacks.find(a => a.key.endsWith('#13')).frames)
      .toEqual([{ key: 'atl', frame: 't1_attack_13_0' }, { key: 'atl', frame: 't1_attack_13_1' }]);
  });
  it('aims left by mirroring the matching right-hand frame', () => {
    const { e, sprite } = make('turret');
    e.setHeading(-10, 0);
    expect(sprite.flipX).toBe(true);
    e.setHeading(-10, -10);
    expect(sprite.flipX).toBe(true);
    expect(sprite.setTexture).toHaveBeenLastCalledWith('atl', 't1_idle_2_0');
    e.setHeading(10, -10);
    expect(sprite.flipX).toBe(false);
  });
  it('squashes and removes the platform with the weapon', () => {
    const { e, image } = make('turret');
    e.setSquash(1.2, 0.8);
    expect(image.setScale).toHaveBeenLastCalledWith(0.6, 0.4);
    e.destroy();
    expect(image.destroy).toHaveBeenCalled();
    expect(e.platform).toBeNull();
  });
});

describe('people: three views from an atlas', () => {
  it('cuts all three views, with none mistaken for a mirrored heading', () => {
    const { created } = make('person');
    expect(created.map(a => a.key).filter(k => k.includes('idle'))).toEqual(['sprite-x-person-idle', 'sprite-x-person-idle#1', 'sprite-x-person-idle#2']);
    expect(created.find(a => a.key.endsWith('idle#2')).frames[3]).toEqual({ key: 'ppl', frame: 't1_idle_2_3' });
  });
  it('walks away in the back view and left as the side view mirrored', () => {
    const { e, sprite } = make('person');
    e.setHeading(0, -5);
    expect(lastPlay(sprite).key).toBe('sprite-x-person-idle#2');
    e.setHeading(-5, 0);
    expect(lastPlay(sprite).key).toBe('sprite-x-person-idle');
    expect(sprite.flipX).toBe(true);
  });
});

describe('falling and getting up', () => {
  const finish = sprite => sprite.once.mock.calls.at(-1)[1]();

  it('plays the fall in the direction faced, then hides the body and its shadow', () => {
    const { e, sprite, image } = make('person');
    e.setHeading(0, 5);
    e.die();
    expect(lastPlay(sprite)).toEqual({ key: 'sprite-x-person-death#1', repeat: 0 });
    expect(sprite.setVisible).not.toHaveBeenCalled();
    finish(sprite);
    expect(sprite.setVisible).toHaveBeenLastCalledWith(false);
    expect(image.setVisible).toHaveBeenLastCalledWith(false);
  });
  it('ignores walk and attack orders while down', () => {
    const { e, sprite } = make('person');
    e.die(); sprite.play.mockClear();
    e.setState('idle'); e.setState('attack');
    expect(sprite.play).not.toHaveBeenCalled();
    expect(e.acting).toBe(true);
  });
  it('a revive during the fall is not undone when the fall would have ended', () => {
    const { e, sprite } = make('person');
    e.die(); e.revive(); finish(sprite);
    expect(sprite.setVisible).toHaveBeenLastCalledWith(true);
    expect(lastPlay(sprite).key).toBe('sprite-x-person-idle');
    expect(e.acting).toBe(false);
  });
  it('art with no fall just disappears', () => {
    const { e, sprite } = make('plain');
    e.die();
    expect(sprite.setVisible).toHaveBeenLastCalledWith(false);
  });
});

describe('a boss sheet', () => {
  it('a state drawn from one side plays that side whichever way she faces', () => {
    const { e, sprite, created } = make('queen');
    e.setHeading(0, -5);
    e.setState('shatter');
    const { key } = lastPlay(sprite);
    const names = created.find(a => a.key === key).frames.map(f => f.frame);
    expect(names).toEqual(['t1_shatter_0_0', 't1_shatter_0_1', 't1_shatter_0_2']);
    expect(created.filter(a => a.key.includes('shatter'))).toHaveLength(1);
  });
  it('linger holds the last frame only', () => {
    const { created } = make('queen');
    expect(created.find(a => a.key.includes('shatter')).frames.map(f => f.duration)).toEqual([undefined, undefined, 700]);
  });
  it('a variant tint comes and goes with the variant', () => {
    const { e, sprite } = make('queen');
    e.setVariant('t3');
    expect(sprite.setTint).toHaveBeenLastCalledWith(0xff8a78);
    sprite.clearTint.mockClear();
    e.setVariant('t2');
    expect(sprite.clearTint).toHaveBeenCalled();
  });
});
