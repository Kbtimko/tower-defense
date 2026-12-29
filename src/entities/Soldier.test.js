import { describe, it, expect, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    GameObjects: {
      Container: class {
        constructor() { this.x = 0; this.y = 0; this.visible = true; this.list = []; }
        add(child) { this.list.push(...[].concat(child)); return this; }
        addAt(child, i) { this.list.splice(i, 0, child); return this; }
        getIndex(child) { return this.list.indexOf(child); }
        setDepth() { return this; }
        setVisible(v) { this.visible = v; return this; }
      }
    }
  }
}));

// A spy that still runs the real layout, so call counts show when it is recomputed.
vi.mock('../systems/soldierFormation.js', async (importOriginal) => {
  const real = await importOriginal();
  return { formationOffsets: vi.fn(real.formationOffsets) };
});

// A spy over the real manifest so one test can declare real 4A art.
vi.mock('../data/sprites.js', async (importOriginal) => {
  const real = await importOriginal();
  return { ...real, getSpriteConfig: vi.fn(real.getSpriteConfig) };
});

import { Soldier } from './Soldier.js';
import { SPRITE_MANIFEST } from '../data/sprites.js';

// Derived so a future soldier resize doesn't strand hardcoded 0.36-era numbers.
const SOLDIER_ART = SPRITE_MANIFEST.find((m) => m.category === 'soldier' && m.type === 'default');
const SOLDIER_SCALE = SOLDIER_ART.scale;
import { SOLDIER_FORMATION, WALK_BOB } from '../data/soldiers.js';
import { formationOffsets } from '../systems/soldierFormation.js';
import { getSpriteConfig } from '../data/sprites.js';

// Records what was drawn and where the Graphics sits, so the tier look can be read back.
const makeGraphics = () => {
  const g = {
    calls: [], x: 0, y: 0, scaleX: 1, scaleY: 1, visible: true,
    setVisible(v) { g.visible = v; return g; },
    setScale(x, y = x) { g.scaleX = x; g.scaleY = y; return g; },
    setPosition(x, y) { g.x = x; g.y = y; return g; },
  };
  for (const m of ['clear', 'fillStyle', 'fillCircle', 'fillRect', 'lineStyle', 'strokeCircle',
                   'fillGradientStyle', 'fillTriangle', 'fillPoints', 'strokePoints']) {
    g[m] = (...args) => { g.calls.push([m, ...args]); return g; };
  }
  return g;
};
const makeScene = () => ({
  add: { graphics: () => makeGraphics(), existing: () => {} },
});

function makeSoldier() {
  return new Soldier(makeScene(), {
    barracks:     { level: 1, branch: null },
    pathProgress: 0,
    pathPoints:   [{x:0,y:0},{x:10,y:0}],
    soldierStats: { hp: 50, damage: 5, respawnDuration: 8, canBlockFlyers: false },
  });
}

describe('Soldier.heal', () => {
  it('restores hp to maxHp when alive', () => {
    const s = makeSoldier();
    s.hp = 10;
    s.heal();
    expect(s.hp).toBe(s.maxHp);
  });

  it('does nothing when dead', () => {
    const s = makeSoldier();
    s.takeDamage(999);
    expect(s.dead).toBe(true);
    const hpBeforeHeal = s.hp;
    s.heal();
    expect(s.dead).toBe(true);
    expect(s.hp).toBe(hpBeforeHeal);
  });

  it('redraws the HP bar after healing', () => {
    const s = makeSoldier();
    s.hp = 10;
    let cleared = false;
    s._hpBar.clear = () => { cleared = true; };
    s.heal();
    expect(cleared).toBe(true);
  });
});

// A barracks-shaped stub owning a real squad on a straight road running right.
const ROAD = [{ x: 0, y: 100 }, { x: 600, y: 100 }];
function makeSquad({ at = 0.5, count = 3, path = ROAD } = {}) {
  const barracks = { level: 1, branch: null, soldierPathProgress: at, soldiers: [] };
  for (let i = 0; i < count; i++) {
    barracks.soldiers.push(new Soldier(makeScene(), {
      barracks, pathProgress: at, pathPoints: path,
      soldierStats: { hp: 50, damage: 5, respawnDuration: 8, canBlockFlyers: false },
    }));
  }
  return barracks;
}
// Stands in for registered art so state/facing calls are observable.
const ART_WIDTH = 48 * SOLDIER_SCALE;
function withSpySprite(s) {
  s._sprite = {
    active: true, states: [], facings: [],
    getDisplaySize: () => ({ width: ART_WIDTH, height: ART_WIDTH }),
    setState(n) { this.states.push(n); },
    setFacing(d) { this.facings.push(d); },
    sprite: { setVisible() {} },
  };
  return s._sprite;
}

describe('Soldier render offset (R12)', () => {
  it('draws every child inside _view, not on the logical container', () => {
    const [s] = makeSquad().soldiers;
    expect(s.list).toEqual([s._view]);
    expect(s._view.list).toContain(s._body);
    expect(s._view.list).toContain(s._hpBar);
  });

  it('keeps the container on the road while _view carries the formation offset', () => {
    const b = makeSquad();
    for (const s of b.soldiers) s.update(0.016);
    const offsets = b.soldiers.map(s => ({ dx: s._view.x, dy: s._view.y }));
    for (const s of b.soldiers) { expect(s.x).toBeCloseTo(300); expect(s.y).toBe(100); }
    // At rest the lead faces upstream (S4): one spacing toward lower progress.
    expect(offsets[0].dx).toBeCloseTo(-SOLDIER_FORMATION.fallbackSpacingPx);
    expect(offsets[1].dy).not.toBe(0);
    expect(new Set(offsets.map(o => `${o.dx},${o.dy}`)).size).toBe(3);
  });

  it('sizes the spacing from the art when it is active', () => {
    const b = makeSquad();
    withSpySprite(b.soldiers[0]);
    b.soldiers[0].update(0.016);
    expect(b.soldiers[0]._view.x).toBeCloseTo(-SOLDIER_FORMATION.spacingFrac * ART_WIDTH);
  });

  it('drawnPosition() is the logical point plus the view offset', () => {
    const b = makeSquad();
    b.soldierPathProgress = 0.8;
    const s = b.soldiers[1];
    s.update(0.1);
    s.update(0.05);
    expect(s._view.x).not.toBe(0);
    expect(s.drawnPosition()).toEqual({ x: s.x + s._view.x, y: s.y + s._view.y });
  });
});

describe('Soldier march animation (R14)', () => {
  it("plays 'move' while marching and 'idle' once arrived", () => {
    const b = makeSquad();
    const spy = withSpySprite(b.soldiers[0]);
    b.soldierPathProgress = 0.52; // 12 px
    b.soldiers[0].update(0.1);
    expect(spy.states.at(-1)).toBe('move');
    b.soldiers[0].update(0.1);
    b.soldiers[0].update(0.1);
    expect(b.soldiers[0].pathProgress).toBe(0.52);
    expect(spy.states.at(-1)).toBe('idle');
  });

  it("plays 'idle' when halted by an enemy", () => {
    const b = makeSquad();
    const spy = withSpySprite(b.soldiers[0]);
    b.soldierPathProgress = 0.8;
    const enemy = { x: b.soldiers[0].x, y: 100, dead: false, def: {} };
    b.soldiers[0].update(0.1, [enemy]);
    expect(b.soldiers[0].pathProgress).toBe(0.5);
    expect(spy.states.at(-1)).toBe('idle');
  });

  it('bobs while marching, and not at all under reduced motion', () => {
    const lead = (b) => formationOffsets(b.soldiers.length, { x: 1, y: 0 }, SOLDIER_FORMATION.fallbackSpacingPx,
      SOLDIER_FORMATION.flankBackFrac)[0];
    const bobs = (reducedMotion) => {
      const b = makeSquad();
      b.soldierPathProgress = 0.9;
      const out = [];
      for (let i = 0; i < 6; i++) {
        b.soldiers[0].update(0.03, [], { reducedMotion });
        out.push(b.soldiers[0]._view.y - lead(b).dy);
      }
      return out;
    };
    expect(Math.max(...bobs(false).map(Math.abs))).toBeGreaterThan(0.5);
    expect(Math.max(...bobs(false).map(Math.abs))).toBeLessThanOrEqual(WALK_BOB.amplitudePx);
    expect(bobs(true).every(v => v === 0)).toBe(true);
  });

  it('E6: faces the way it walks and flips when walking back', () => {
    const b = makeSquad();
    const spy = withSpySprite(b.soldiers[0]);
    b.soldierPathProgress = 0.8;
    b.soldiers[0].update(0.1);
    expect(spy.facings.at(-1)).toBeGreaterThan(0);
    b.soldierPathProgress = 0.2;
    b.soldiers[0].update(0.1);
    expect(spy.facings.at(-1)).toBeLessThan(0);
  });

  it('E6: facing is deadzoned on a steep road', () => {
    // dx is 1/10 of dy: a real but tiny leftward-or-rightward lean that must not mirror the art.
    const b = makeSquad({ path: [{ x: 0, y: 0 }, { x: 10, y: 100 }] });
    const spy = withSpySprite(b.soldiers[0]);
    b.soldierPathProgress = 0.9;
    b.soldiers[0].update(0.1);
    b.soldierPathProgress = 0.1;
    b.soldiers[0].update(0.1);
    expect(spy.facings.length).toBeGreaterThan(0);
    expect(spy.facings.every(d => d === 0)).toBe(true);
  });

  it('S4: at rest the soldier faces upstream', () => {
    const b = makeSquad();
    const spy = withSpySprite(b.soldiers[0]);
    b.soldiers[0].update(0.016);
    expect(spy.facings.at(-1)).toBeLessThan(0);
  });
});

describe('Soldier formation turns (ruling 9)', () => {
  const S = SOLDIER_FORMATION.fallbackSpacingPx;
  // Lead at rest sits one spacing upstream (-S); ordered downstream it belongs at +S.
  const orderDownstream = () => {
    const b = makeSquad();
    b.soldiers[0].update(0.02);
    expect(b.soldiers[0]._view.x).toBeCloseTo(-S);
    b.soldierPathProgress = 0.9;
    return b.soldiers[0];
  };

  it('eases the flip part-way on a short frame and lands by turnMs', () => {
    const s = orderDownstream();
    const stepMs = SOLDIER_FORMATION.turnMs / 6;
    s.update(stepMs / 1000);
    expect(s._view.x).toBeGreaterThan(-S + 0.1);
    expect(s._view.x).toBeLessThan(S - 0.1);
    for (let i = 0; i < 4; i++) s.update(stepMs / 1000);
    expect(s._view.x).toBeLessThan(S - 0.1); // 5/6 of turnMs: not there yet
    s.update(stepMs / 1000);
    expect(s._view.x).toBeCloseTo(S, 6);
  });

  it('snaps in one frame under reduced motion', () => {
    const s = orderDownstream();
    s.update(0.001, [], { reducedMotion: true });
    expect(s._view.x).toBeCloseTo(S, 9);
  });

  it('a soldier killed mid-march respawns straight into its rest slot (no ease)', () => {
    const s = orderDownstream();
    for (let i = 0; i < 3; i++) s.update(0.1); // marching: the lead is out front, downstream
    expect(s._view.x).toBeCloseTo(S, 6);
    s.takeDamage(1e9);
    s.respawn(); // back at the rally point (0.9), at rest: the lead belongs upstream
    s.update(0.001);
    expect(s._view.x).toBeCloseTo(-S, 9);
    expect(s._view.y).toBeCloseTo(0, 9);
  });

  it('does not ease the very first layout (no spread-out animation on spawn)', () => {
    const [s] = makeSquad().soldiers;
    s.update(0.001);
    expect(s._view.x).toBeCloseTo(-S, 9);
  });
});

describe('Soldier layout cost (minor 1)', () => {
  it('recomputes the formation while marching or when the squad changes, not every frame at rest', () => {
    const b = makeSquad();
    const [s] = b.soldiers;
    s.update(0.016);
    formationOffsets.mockClear();
    for (let i = 0; i < 5; i++) s.update(0.016);
    expect(formationOffsets).not.toHaveBeenCalled();
    b.soldiers.push(makeSquad().soldiers[0]);
    s.update(0.016);
    expect(formationOffsets).toHaveBeenCalledTimes(1);
    b.soldierPathProgress = 0.9;
    s.update(0.016);
    s.update(0.016);
    expect(formationOffsets).toHaveBeenCalledTimes(3);
  });
});

describe('Soldier outside its squad list (minor 2)', () => {
  it('draws with no offset instead of throwing', () => {
    const b = makeSquad();
    const stray = b.soldiers.pop();
    expect(() => stray.update(0.016)).not.toThrow();
    expect(stray._view.x).toBe(0);
    expect(stray._view.y).toBe(0);
  });
});

describe('Soldier tier look (R16, R16b, S9, S10)', () => {
  const BASE_KEYS = ['sprite-soldier-default-idle', 'sprite-soldier-default-attack'];
  const CELL = 48; // soldier frame width (src/data/sprites.js)
  // Real displayWidth follows the scale, so getDisplaySize() carries the tier scale.
  const makeSprite = () => ({
    x: 0, y: 0, scaleX: 1, scaleY: 1, flipX: false, visible: true,
    displayWidth: CELL, displayHeight: CELL,
    setOrigin() { return this; },
    setScale(x, y = x) {
      this.scaleX = x; this.scaleY = y;
      this.displayWidth = CELL * Math.abs(x); this.displayHeight = CELL * Math.abs(y);
      return this;
    },
    setFlipX(f) { this.flipX = f; return this; },
    setVisible(v) { this.visible = v; return this; },
    setTexture() {}, play() {}, on() {}, once() {}, destroy() {},
  });
  const makeImage = () => {
    const img = { destroy() {} };
    for (const m of ['setPosition', 'setDisplaySize', 'setAlpha', 'setVisible']) img[m] = () => img;
    return img;
  };
  const artScene = (spriteKeys) => ({
    add: { graphics: () => makeGraphics(), sprite: makeSprite, image: makeImage, existing() {} },
    anims: { exists: () => true, create() {}, generateFrameNumbers: () => [] },
    textures: { exists: () => true },
    game: { registry: { get: () => spriteKeys } },
  });
  const STATS = { hp: 50, damage: 5, respawnDuration: 8, canBlockFlyers: false };

  function squad({ level = 1, branch = null, keys = null, path = ROAD, at = 0.5 } = {}) {
    const barracks = { level, branch, soldierPathProgress: at, soldiers: [] };
    const scene = keys ? artScene(keys) : makeScene();
    barracks.soldiers.push(new Soldier(scene, { barracks, pathProgress: at, pathPoints: path, soldierStats: STATS }));
    return { barracks, s: barracks.soldiers[0] };
  }
  const lastFill = (g) => g.calls.filter(c => c[0] === 'fillStyle').at(-1)[1];

  it('takes the art of its tier at its own size', () => {
    const { s } = squad({ level: 3, keys: [...BASE_KEYS, 'sprite-soldier-default-idle-t3'] });
    expect(s._sprite.active).toBe(true);
    expect(s._sprite.resolvedKey('idle')).toMatch(/-t3$/);
    expect(s._sprite.sprite.scaleX).toBe(SOLDIER_SCALE);
  });

  it('E12: with no art the fallback body takes the tier colour and grows from its foot', () => {
    const { s } = squad({ level: 4, branch: 'B' });
    expect(s._sprite.active).toBe(false);
    expect(lastFill(s._body)).toBe(0xffd34d);
    expect(s._body.scaleX).toBeCloseTo(1.3, 9);
    expect(s._body.scaleY).toBeCloseTo(1.3, 9);
    expect(s._body.y).toBeCloseTo((1 - 1.3) * 4, 9);
  });

  it('T1 keeps the old green body at full size', () => {
    const { s } = squad();
    expect(lastFill(s._body)).toBe(0x4caf50);
    expect(s._body.scaleX).toBe(1);
    expect(s._body.y).toBeCloseTo(0, 9);
  });

  it('E17: dying and respawning keeps the look built for the barracks tier', () => {
    const { barracks, s } = squad({ level: 3, keys: [...BASE_KEYS, 'sprite-soldier-default-idle-t3'] });
    // A barracks change that did not rebuild this soldier must not restyle it.
    barracks.level = 4; barracks.branch = 'B';
    s.takeDamage(999);
    s.respawn();
    s.update(0.016);
    expect(s._variant).toBe('t3');
    expect(s._sprite.tierScale()).toBe(1);
    expect(s._sprite.sprite.scaleX).toBe(SOLDIER_SCALE);
    expect(s._sprite.resolvedKey('idle')).toBe('sprite-soldier-default-idle-t3');
    expect(s.lookSnapshot().key).toBe('sprite-soldier-default-idle-t3');
  });

  it('lookSnapshot reports the tier, key and scale', () => {
    const { s } = squad({ level: 4, branch: 'A', keys: BASE_KEYS });
    expect(s.lookSnapshot()).toEqual({
      level: 4, branch: 'A', key: 'sprite-soldier-default-idle', scale: 1, dead: false, drawnTier: null,
    });
    s._sprite.sprite.frame = { name: 't4a_idle_2_0' };
    expect(s.lookSnapshot().drawnTier).toBe('t4a');
  });
});

describe('Soldier in a fight', () => {
  const ROAD_UP = [{ x: 100, y: 600 }, { x: 100, y: 0 }];
  function fighter(states = ['idle', 'move', 'attack', 'death']) {
    const s = makeSquad({ count: 1, path: ROAD_UP }).soldiers[0];
    const log = { headings: [], states: [] };
    s._sprite = {
      active: true, acting: false,
      hasState: n => states.includes(n),
      getDisplaySize: () => ({ width: 30, height: 46 }),
      windUp: 0.1, land: () => log.states.push('land'),
      setState: n => log.states.push(n), setFacing() {}, setHeading: (x, y) => log.headings.push([Math.sign(Math.round(x)), Math.sign(Math.round(y))]),
      die: vi.fn(), revive: vi.fn(),
    };
    return { s, log };
  }

  it('turns to the enemy it strikes and keeps facing it until the next swing is due', () => {
    const { s, log } = fighter();
    s.update(0.016);
    expect(log.headings.at(-1)).toEqual([0, 1]); // upstream, where enemies come from
    s.strike({ x: s.drawnPosition().x + 40, y: s.drawnPosition().y });
    expect(log.headings.at(-1)).toEqual([1, 0]);
    expect(log.states.at(-1)).toBe('land');
    s.update(1 / s.attackRate);
    expect(log.headings.at(-1)).toEqual([1, 0]);
    s.update(1 / s.attackRate);
    expect(log.headings.at(-1)).toEqual([0, 1]);
  });

  it('starts the swing only when its blow is about to be due', () => {
    const { s, log } = fighter();
    const enemy = { x: s.drawnPosition().x + 40, y: s.drawnPosition().y };
    s.attackTimer = 0.11; s.windUp(enemy);
    expect(log.states).toEqual([]);
    s.attackTimer = 0.1; s.windUp(enemy);
    expect(log.states).toEqual(['attack']);
    expect(log.headings.at(-1)).toEqual([1, 0]);
  });

  it('does not turn mid-swing', () => {
    const { s, log } = fighter();
    s._sprite.acting = true;
    s.update(0.016);
    expect(log.headings).toEqual([]);
  });

  it('a drawn walk brings its own bounce; without one the bob stays', () => {
    const lift = (states) => {
      const { s } = fighter(states);
      s.barracks.soldierPathProgress = 0.9;
      s.update(0.0625);
      return Math.abs(s._view.y - s._offset.dy);
    };
    expect(lift(['idle', 'move'])).toBe(0);
    expect(lift(['idle'])).toBeGreaterThan(1);
  });

  it('falls on death and gets up on respawn', () => {
    const { s } = fighter();
    s.takeDamage(999);
    expect(s._sprite.die).toHaveBeenCalledTimes(1);
    s.respawn();
    expect(s._sprite.revive).toHaveBeenCalledTimes(1);
  });
});
