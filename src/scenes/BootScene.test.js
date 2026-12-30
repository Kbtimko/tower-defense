import BootScene from './BootScene.js';
import { MAPS } from '../data/maps.js';
import { STORY_SPEAKERS } from '../data/story.js';
import { portraitPath, REGISTERED_PORTRAITS, registerPortraits } from '../systems/portraitFallback.js';
import { SPRITE_MANIFEST } from '../data/sprites.js';
import { spriteTextureKey } from '../systems/spriteKeys.js';
import { UNIT_ART } from '../data/unitArt.js';
import { ENEMY_ART } from '../data/enemyArt.js';
import { TOWER_DEFS } from '../data/towers.js';
import { BACKDROP_ART } from '../data/worldMap.js';

import { setRenderScale } from '../systems/renderScale.js';

vi.mock('phaser', () => ({
  default: { Scene: class { constructor() {} } },
}));
// The live spriteVariants.js fills up as `npm run art:apply` declares tier art, and
// this suite is part of apply's gate; every variant here is declared by the test.
vi.mock('../data/spriteVariants.js', () => ({ SPRITE_VARIANTS: {} }));
const savedSettings = vi.hoisted(() => ({ value: { ambientMotion: null } }));
vi.mock('../systems/SaveManager.js', () => ({
  SaveManager: class { getSettings() { return { ...savedSettings.value }; } },
}));
vi.mock('../systems/fxTextures.js', () => ({ generateFxTextures() {} }));
vi.mock('../ui/loadingBar.js', () => ({ attachLoadingBar() {} }));
const rescued = vi.hoisted(() => []);
vi.mock('../systems/slowLoadRescue.js', () => ({ rescueSlowLoad: loader => rescued.push(loader) }));
vi.mock('../systems/AudioManager.js', () => ({ getOrCreateAudioManager: () => ({ loadAssets(scene) { scene.load.audio?.('ui-click', []); } }) }));
vi.mock('../systems/AmbientBackgroundLayer.js', () => ({ resolveAmbientMotion: (saved, _) => saved ?? true }));

describe('BootScene', () => {
  it('loads no map backdrop: each one loads when its map opens', () => {
    const scene = new BootScene();
    const loaded = [];
    scene.game = { registry: { set() {} }, events: { on() {} } };
    scene.load = {
      image: (key, path) => loaded.push({ key, path }),
      spritesheet: (key, path) => loaded.push({ key, path }),
      atlas: (key, path) => loaded.push({ key, path }),
    };
    scene.preload();

    expect(loaded.length).toBeGreaterThan(0);
    for (const m of MAPS) expect(loaded.map(l => l.key)).not.toContain(`bg_map_${m.id}`);
    expect(loaded.filter(l => l.path.includes('assets/backgrounds/'))).toEqual([]);
  });

  it('puts its loader under the slow-connection rescue', () => {
    const scene = new BootScene();
    scene.game = { registry: { set() {} }, events: { on() {} } };
    scene.load = { image() {}, spritesheet() {}, atlas() {} };
    rescued.length = 0;
    scene.preload();
    expect(rescued).toEqual([scene.load]);
  });

  it('still preloads the spark particle texture', () => {
    const scene = new BootScene();
    const loaded = [];
    scene.game = { registry: { set() {} }, events: { on() {} } };
    scene.load = { image: (key, path) => loaded.push({ key, path }), spritesheet() {}, atlas() {} };
    scene.preload();
    expect(loaded.find(l => l.key === 'spark')).toBeDefined();
  });

  it('loads each manifest sprite state by frame count: spritesheet when animated, image when static', () => {
    const scene = new BootScene();
    const sheets = [];
    const images = [];
    scene.game = { registry: { set() {} }, events: { on() {} } };
    scene.load = {
      image: (key, path) => images.push({ key, path }),
      spritesheet: (key, path, cfg) => sheets.push({ key, path, cfg }),
      atlas() {},
    };
    scene.preload();

    for (const entry of SPRITE_MANIFEST.filter(e => !e.atlas)) {
      for (const [state, def] of Object.entries(entry.states ?? {})) {
        const key = spriteTextureKey(entry.category, entry.type, state);
        if (def.rows > 1 || (def.frames && def.frames > 1)) {
          const found = sheets.find(s => s.key === key);
          expect(found, `${key} should load as a spritesheet`).toBeDefined();
          expect(found.path).toBe(def.path);
          expect(found.cfg).toEqual({ frameWidth: def.frameWidth, frameHeight: def.frameHeight });
        } else {
          expect(images.find(i => i.key === key), `${key} should load as an image`).toBeDefined();
        }
      }
    }
  });

  it('preloads one image per story speaker portrait', () => {
    const scene = new BootScene();
    const loaded = [];
    scene.game = { registry: { set() {} }, events: { on() {} } };
    scene.load = { image: (key, path) => loaded.push({ key, path }), spritesheet() {}, atlas() {} };
    scene.preload();

    for (const sp of Object.values(STORY_SPEAKERS)) {
      const found = loaded.find(l => l.key === sp.portraitKey);
      expect(found).toBeDefined();
      expect(found.path).toBe(portraitPath(sp.portraitKey));
    }
  });
});

describe('BootScene sprite loading by render scale', () => {
  afterEach(() => setRenderScale(1));

  function preloadSprites() {
    const scene = new BootScene();
    const sheets = [];
    const images = [];
    const atlases = [];
    scene.game = { registry: { set() {} }, events: { on() {} } };
    scene.load = {
      image: (key, path) => images.push({ key, path }),
      spritesheet: (key, path, cfg) => sheets.push({ key, path, cfg }),
      atlas: (key, png, json) => atlases.push({ key, png, json }),
    };
    scene.preload();
    return { sheets, images, atlases };
  }

  it('at k=2 queues @2x sheets with doubled frames', () => {
    setRenderScale(2);
    const { sheets, images } = preloadSprites();
    const brute = sheets.find(s => s.key === spriteTextureKey('enemy', 'brute', 'move'));
    const brute1x = SPRITE_MANIFEST.find(e => e.category === 'enemy' && e.type === 'brute').states.move;
    expect(brute.path).toBe(brute1x.path.replace('.png', '@2x.png'));
    expect(brute.cfg).toEqual({ frameWidth: brute1x.frameWidth * 2, frameHeight: brute1x.frameHeight * 2 });
  });

  it.each([[1, ''], [2, '@2x']])('at k=%i queues one atlas per tower, unit and enemy, and the shared platform once', (k, suffix) => {
    setRenderScale(k);
    const { images, atlases } = preloadSprites();
    expect(atlases).toHaveLength(Object.keys(TOWER_DEFS).length + UNIT_ART.length + ENEMY_ART.length);
    for (const { atlas } of [...UNIT_ART, ...ENEMY_ART]) {
      const base = atlas.path.replace('.png', suffix);
      expect(atlases).toContainEqual({ key: atlas.key, png: `${base}.png`, json: `${base}.json` });
    }
    for (const t of Object.keys(TOWER_DEFS)) {
      const base = `assets/sprites/towers/${t}${suffix}`;
      expect(atlases).toContainEqual({ key: `atlas-tower-${t}`, png: `${base}.png`, json: `${base}.json` });
    }
    expect(images.filter(i => i.key === 'tower-platform'))
      .toEqual([{ key: 'tower-platform', path: `assets/sprites/towers/platform${suffix}.png` }]);
  });

  it('at k=1 queues no @2x url', () => {
    setRenderScale(1);
    const { sheets, images } = preloadSprites();
    const urls = [...sheets, ...images].map(l => l.path);
    expect(urls.filter(u => u.includes('@2x'))).toEqual([]);
  });
});

describe('BootScene portrait registration', () => {
  function makeScene(existingTextures) {
    const scene = new BootScene();
    scene.game = { registry: { set() {} }, events: { on() {} } };
    scene.load = { image() {}, spritesheet() {}, atlas() {} };
    scene.textures = { exists: key => existingTextures.includes(key) };
    scene.scene = { start() {}, launch() {} };
    return scene;
  }

  beforeEach(() => registerPortraits([]));

  it('registers nothing when no portrait art has landed yet (today)', () => {
    makeScene([]).create();
    expect(REGISTERED_PORTRAITS.size).toBe(0);
  });

  it('registers only the portraits whose texture actually loaded', () => {
    makeScene(['portrait-rael']).create();
    expect([...REGISTERED_PORTRAITS]).toEqual(['portrait-rael']);
  });

  it("hands off to TitleScene with an object (never bare: Phaser would keep stale data)", () => {
    const scene = makeScene([]);
    const start = vi.fn();
    scene.scene = { start, launch() {} };
    scene.create();
    expect(start).toHaveBeenCalledWith('TitleScene', {});
  });

  describe('editor route gate (#88e)', () => {
    afterEach(() => vi.unstubAllEnvs());

    function boot(url) {
      const scene = makeScene([]);
      const start = vi.fn();
      scene.scene = { start, launch() {} };
      window.history.replaceState(null, '', url);
      try { scene.create(); } finally { window.history.replaceState(null, '', '/'); }
      return start;
    }

    it('ignores ?edit=1 in a production build and boots to the title', () => {
      vi.stubEnv('DEV', false);
      vi.stubEnv('MODE', 'production');
      const start = boot('/?edit=1&map=3');
      expect(start).toHaveBeenCalledWith('TitleScene', {});
      expect(start).not.toHaveBeenCalledWith('MapEditorScene', expect.anything());
    });

    it('opens the editor in a capture build', () => {
      vi.stubEnv('DEV', false);
      vi.stubEnv('MODE', 'capture');
      expect(boot('/?edit=1&map=3')).toHaveBeenCalledWith('MapEditorScene', { mapId: 3 });
    });

    it('opens the editor in dev', () => {
      expect(boot('/?edit=1&map=3')).toHaveBeenCalledWith('MapEditorScene', { mapId: 3 });
    });
  });

  it('registers every portrait once all the art exists', () => {
    const all = Object.values(STORY_SPEAKERS).map(sp => sp.portraitKey);
    makeScene(all).create();
    expect(new Set(REGISTERED_PORTRAITS)).toEqual(new Set(all));
  });
});

describe('BootScene world-map backdrop probe (deferred asset, spec 4.4)', () => {
  function run(existingTextures) {
    const scene = new BootScene();
    const set = new Map();
    const loaded = [];
    scene.game = { registry: { set: (k, v) => set.set(k, v) }, events: { on() {} } };
    scene.load = { image: (key, path) => loaded.push({ key, path }), spritesheet() {}, atlas() {} };
    scene.textures = { exists: key => existingTextures.includes(key) };
    scene.scene = { start() {}, launch() {} };
    scene.preload();
    scene.create();
    return { set, loaded };
  }

  // The slot is empty today: queueing a load for a missing file logs
  // "Failed to process file" on every boot (the matrix fails on console errors).
  it('queues no backdrop load while the slot is empty, and registers false', () => {
    expect(BACKDROP_ART).toBeNull();
    const { loaded, set } = run([]);
    expect(loaded.some(l => l.key === 'wm_backdrop' || l.path == null)).toBe(false);
    expect(set.get('worldBackdrop')).toBe(false);
  });
});
// A filled slot (art dropped in): BootScene.backdrop.test.js.

describe('BootScene autoSend registry seed (#51)', () => {
  function seed(settings) {
    savedSettings.value = settings;
    const scene = new BootScene();
    const set = new Map();
    scene.game = { registry: { set: (k, v) => set.set(k, v) }, events: { on() {} } };
    scene.load = { image() {}, spritesheet() {}, atlas() {} };
    try { scene.preload(); } finally { savedSettings.value = { ambientMotion: null }; }
    return set.get('autoSend');
  }

  it('a save without the key seeds autoSend true', () => {
    expect(seed({ ambientMotion: null })).toBe(true);
  });

  it('an explicit false seeds autoSend false', () => {
    expect(seed({ ambientMotion: null, autoSend: false })).toBe(false);
  });
});

describe('BootScene sprite key registration', () => {
  const TIER_SUFFIX = /-t(1|2|3|4a|4b)$/;

  function run(existing) {
    const scene = new BootScene();
    const set = new Map();
    const loaded = [];
    const keys = new Set(existing);
    scene.game = { registry: { set: (k, v) => set.set(k, v) }, events: { on() {} } };
    scene.load = {
      image: (key, path) => loaded.push({ key, path }),
      spritesheet: (key, path, cfg) => loaded.push({ key, path, cfg }),
      atlas: (key, path) => loaded.push({ key, path }),
    };
    scene.textures = {
      exists: key => keys.has(key),
    };
    scene.scene = { start() {}, launch() {} };
    scene.preload();
    scene.create();
    return { set, loaded };
  }

  // Flat sheets register one key per file; an atlas is one file that vouches for every tier.
  const flat = SPRITE_MANIFEST.filter(e => !e.atlas);
  const baseKeys = () => flat.flatMap(e =>
    Object.keys(e.states ?? {}).map(st => spriteTextureKey(e.category, e.type, st)));

  it('an atlas that loaded registers every state of every tier, and one that failed registers none', () => {
    const keys = run([...baseKeys(), 'atlas-tower-cannon']).set.get('spriteKeys');
    expect(keys.filter(k => k.startsWith('sprite-tower-')).sort()).toEqual(
      ['idle', 'attack'].flatMap(st => ['', '-t2', '-t3', '-t4a', '-t4b'].map(v => `sprite-tower-cannon-${st}${v}`)).sort());
  });

  it('queues no variant load while the manifest declares none (no boot 404)', () => {
    const { loaded } = run([]);
    expect(loaded.filter(l => TIER_SUFFIX.test(l.key))).toEqual([]);
  });
});

describe('BootScene graphics registry seed (roadmap 6.1)', () => {
  it('a saved graphics:low seeds the resolved flags and the env for live re-resolve', () => {
    savedSettings.value = { ambientMotion: null, graphics: 'low' };
    const scene = new BootScene();
    const set = new Map();
    scene.game = { registry: { set: (k, v) => set.set(k, v) }, events: { on() {} } };
    scene.load = { image() {}, spritesheet() {}, atlas() {} };
    try { scene.preload(); } finally { savedSettings.value = { ambientMotion: null }; }
    expect(set.get('mapGrade')).toBe(false);
    expect(set.get('ambientFx')).toBe(false);
    expect(set.get('particleScale')).toBe(0.5);
    expect(set.get('graphicsEnv')).toEqual({ webgl: expect.any(Boolean), touch: expect.any(Boolean) });
  });
});

describe('BootScene and audio', () => {
  // A phone whose browser never finished decoding one sound sat at "Loading 100%"
  // for good: Phaser's bar counts downloads, but create() waits for decoding too.
  it('never puts a sound in the loader the menu waits for; AudioScene loads them', () => {
    const scene = new BootScene();
    const calls = [];
    const audio = vi.fn();
    scene.game = { registry: { set() {} }, events: { on() {} } };
    scene.load = { image() {}, spritesheet() {}, atlas() {}, audio };
    scene.textures = { exists: () => false };
    scene.scene = { start: key => calls.push(`start ${key}`), launch: key => calls.push(`launch ${key}`) };
    scene.preload();
    scene.create();
    expect(audio).not.toHaveBeenCalled();
    expect(calls).toEqual(['launch AudioScene', 'start TitleScene']);
  });
});
