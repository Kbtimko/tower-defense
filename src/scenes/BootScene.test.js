import BootScene from './BootScene.js';
import { MAPS } from '../data/maps.js';
import { STORY_SPEAKERS } from '../data/story.js';
import { portraitPath, REGISTERED_PORTRAITS, registerPortraits } from '../systems/portraitFallback.js';
import { SPRITE_MANIFEST } from '../data/sprites.js';
import { spriteTextureKey } from '../systems/spriteKeys.js';
import { TOWER_DEFS } from '../data/towers.js';
import { BACKDROP_ART } from '../data/worldMap.js';
import { SOLDIER_RECOLOR } from '../data/tierLooks.js';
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

  it('at k=2 queues @2x sheets with doubled frames, and the drone too', () => {
    setRenderScale(2);
    const { sheets, images } = preloadSprites();
    const drone = sheets.find(s => s.key === spriteTextureKey('enemy', 'drone', 'move'));
    const drone1x = SPRITE_MANIFEST.find(e => e.category === 'enemy' && e.type === 'drone').states.move;
    expect(drone.path).toBe(drone1x.path.replace('.png', '@2x.png'));
    expect(drone.cfg).toEqual({ frameWidth: drone1x.frameWidth * 2, frameHeight: drone1x.frameHeight * 2 });
  });

  it.each([[1, ''], [2, '@2x']])('at k=%i queues one atlas per tower type and the shared platform once', (k, suffix) => {
    setRenderScale(k);
    const { images, atlases } = preloadSprites();
    expect(atlases).toEqual(Object.keys(TOWER_DEFS).map(() => expect.anything()));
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

describe('BootScene soldier tier textures (#49 R2, R15)', () => {
  const SOLDIER = SPRITE_MANIFEST.find(e => e.category === 'soldier' && e.type === 'default');
  const TIER_SUFFIX = /-t(1|2|3|4a|4b)$/;

  function run(existing, { variants, failGet = false } = {}) {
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
      get: () => {
        if (failGet) throw new Error('no source');
        return { getSourceImage: () => ({ width: 96, height: 48 }) };
      },
      createCanvas: (key, w, h) => {
        keys.add(key);
        return { draw() {}, getData: () => ({ data: new Uint8ClampedArray(w * h * 4) }), putData() {}, refresh() {} };
      },
      addSpriteSheet() {},
      remove: key => keys.delete(key),
    };
    scene.scene = { start() {}, launch() {} };
    if (variants) SOLDIER.variants = variants;
    try {
      scene.preload();
      scene.create();
    } finally {
      delete SOLDIER.variants;
    }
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

  it('appends the generated soldier keys AFTER the scanned manifest keys', () => {
    const scanned = baseKeys();
    const { set } = run(scanned);
    const keys = set.get('spriteKeys');
    expect(keys.slice(0, scanned.length)).toEqual(scanned);
    const generated = keys.slice(scanned.length);
    expect(generated.length).toBe(Object.keys(SOLDIER_RECOLOR).length * Object.keys(SOLDIER.states).length);
    expect(generated.every(k => k.startsWith('sprite-soldier-default-') && TIER_SUFFIX.test(k))).toBe(true);
    expect(set.get('soldierTierFailed')).toEqual([]);
  });

  it('surfaces a failed generation in the registry and keeps only the scanned keys', () => {
    const scanned = baseKeys();
    const { set } = run(scanned, { failGet: true });
    expect(set.get('spriteKeys')).toEqual(scanned);
    expect(set.get('soldierTierFailed')).toHaveLength(Object.keys(SOLDIER_RECOLOR).length * Object.keys(SOLDIER.states).length);
  });

  it('loads a declared variant state under its variant key and records it when it loaded (E14: no generated copy)', () => {
    const def = { path: 'assets/sprites/soldiers/default_idle_t4a.png', frameWidth: 48, frameHeight: 48, frames: 6, frameRate: 8 };
    const vKey = 'sprite-soldier-default-idle-t4a';
    const scanned = baseKeys();
    const { loaded, set } = run([...scanned, vKey], { variants: { t4a: { states: { idle: def } } } });

    expect(loaded.find(l => l.key === vKey)).toEqual({ key: vKey, path: def.path, cfg: { frameWidth: 48, frameHeight: 48 } });
    const keys = set.get('spriteKeys');
    expect(keys.filter(k => k === vKey)).toHaveLength(1);
    expect(keys.indexOf(vKey)).toBeLessThan(scanned.length + 1);
  });

  it('E15: a declared variant that failed to load is filled by generation', () => {
    const def = { path: 'assets/sprites/soldiers/missing.png', frameWidth: 48, frameHeight: 48, frames: 6 };
    const vKey = 'sprite-soldier-default-idle-t4a';
    const scanned = baseKeys();
    const { set } = run(scanned, { variants: { t4a: { states: { idle: def } } } });
    const keys = set.get('spriteKeys');
    expect(keys.indexOf(vKey)).toBeGreaterThanOrEqual(scanned.length);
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
