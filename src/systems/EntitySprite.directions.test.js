import { describe, it, expect, vi } from 'vitest';

const sheet = (frames, rows) => ({ path: 'p.png', frameWidth: 8, frameHeight: 8, frames, frameRate: 10, rows });
const CONFIGS = {
  brute: { directions: 3, scale: 1, body: { width: 30, height: 50 }, states: { move: sheet(10, 3), attack: sheet(9, 3), death: sheet(9, 3) } },
  cannon: {
    directions: 16, ownTierSize: true, scale: 1, ground: { footY: 10, width: 20 }, muzzle: { reach: 20, lift: 5 },
    states: { idle: sheet(1, 16), attack: sheet(4, 16) },
    variants: { t4a: { directions: null, ownTierSize: false, muzzle: null, states: { idle: sheet(1), attack: sheet(5) } } },
  },
  plain: { scale: 1, states: { move: sheet(4), attack: sheet(4) } },
};
vi.mock('../data/sprites.js', () => ({ getSpriteConfig: (_c, type) => CONFIGS[type] ?? null }));
import { EntitySprite } from './EntitySprite.js';

function make(type) {
  const cfg = CONFIGS[type];
  const keys = [...Object.keys(cfg.states).map(s => `sprite-x-${type}-${s}`),
    ...Object.entries(cfg.variants ?? {}).flatMap(([v, d]) => Object.keys(d.states).map(s => `sprite-x-${type}-${s}-${v}`))];
  const sprite = { flipX: false, anims: { currentFrame: null, stop: vi.fn() }, displayWidth: 96, displayHeight: 96, y: 0 };
  for (const m of ['setOrigin', 'setScale', 'on', 'once', 'clearTint']) sprite[m] = vi.fn(() => sprite);
  sprite.setFlipX = vi.fn(v => { sprite.flipX = v; return sprite; });
  sprite.setTexture = vi.fn(() => sprite);
  sprite.play = vi.fn(() => sprite);
  const created = [];
  const image = { setPosition: () => image, setDisplaySize: () => image, setAlpha: () => image };
  const scene = {
    add: { sprite: () => sprite, image: () => image },
    textures: { exists: () => true },
    anims: { exists: k => created.some(a => a.key === k), create: a => created.push(a), generateFrameNumbers: (t, r) => ({ t, ...r }) },
    game: { registry: { get: () => keys } },
  };
  const e = new EntitySprite({ addAt: vi.fn() }, scene, { category: 'x', type });
  sprite.play.mockClear(); sprite.setTexture.mockClear();
  return { e, sprite, created };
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
