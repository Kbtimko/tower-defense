import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { AudioManager, getOrCreateAudioManager, SFX_KEYS } from './AudioManager.js';
import { SaveManager } from './SaveManager.js';

function makeGame() {
  return {
    sound: { sounds: [], add: () => ({ play() {}, stop() {}, setVolume() {} }) },
    cache: { audio: { has: () => true, remove() {}, events: { on() {} } } },
    registry: new Map(),
  };
}

beforeEach(() => { localStorage.clear(); vi.useFakeTimers(); });

describe('AudioManager volume & mute', () => {
  it('defaults match SaveManager defaults on first load', () => {
    const sm = new SaveManager();
    const am = new AudioManager(makeGame(), sm);
    expect(am.getSettings()).toEqual({
      masterVol: 0.8, sfxVol: 1.0, musicVol: 0.6, muted: false, ambientMotion: null, graphics: 'auto', autoSend: true,
    });
  });

  it('setMasterVolume clamps to [0,1]', () => {
    const am = new AudioManager(makeGame(), new SaveManager());
    am.setMasterVolume(1.5);
    expect(am.getSettings().masterVol).toBe(1);
    am.setMasterVolume(-0.5);
    expect(am.getSettings().masterVol).toBe(0);
  });

  it('effective volume = master x channel x (muted ? 0 : 1)', () => {
    const am = new AudioManager(makeGame(), new SaveManager());
    am.setMasterVolume(0.5); am.setSfxVolume(0.4);
    expect(am.getEffectiveVolume('sfx')).toBeCloseTo(0.2);
    am.setMuted(true);
    expect(am.getEffectiveVolume('sfx')).toBe(0);
    am.setMuted(false);
    expect(am.getEffectiveVolume('sfx')).toBeCloseTo(0.2);
  });

  it('setMasterVolume persists via SaveManager after 300ms debounce', () => {
    const sm = new SaveManager();
    const am = new AudioManager(makeGame(), sm);
    am.setMasterVolume(0.3);
    expect(sm.getSettings().masterVol).toBe(0.8); // not yet flushed
    vi.advanceTimersByTime(300);
    expect(sm.getSettings().masterVol).toBe(0.3);
  });

  it('rapid slider drags only persist once after the debounce window', () => {
    const sm = new SaveManager();
    const spy = vi.spyOn(sm, 'setSettings');
    const am = new AudioManager(makeGame(), sm);
    am.setMasterVolume(0.1);
    am.setMasterVolume(0.2);
    am.setMasterVolume(0.3);
    vi.advanceTimersByTime(300);
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy).toHaveBeenLastCalledWith({ masterVol: 0.3 });
  });
});

describe('AudioManager SFX', () => {
  function makeGameWithSpy() {
    const playSpy = vi.fn();
    const setVolSpy = vi.fn();
    const fakeSound = { play: playSpy, setVolume: setVolSpy, stop: vi.fn(), isPlaying: true };
    const addSpy = vi.fn(() => fakeSound);
    return {
      game: { sound: { sounds: [fakeSound], add: addSpy }, cache: { audio: { has: () => true } }, registry: new Map() },
      playSpy, setVolSpy, addSpy, fakeSound,
    };
  }

  it('playSfx calls scene.sound.add(key) once per key and plays with effective volume', () => {
    const { game, addSpy, playSpy } = makeGameWithSpy();
    const am = new AudioManager(game, new SaveManager());
    am.playSfx('tower-fire-cannon');
    expect(addSpy).toHaveBeenCalledWith('tower-fire-cannon');
    expect(playSpy).toHaveBeenCalledWith(expect.objectContaining({ volume: 0.8 }));
  });

  it('playSfx with muted: true plays at volume 0', () => {
    const { game, playSpy } = makeGameWithSpy();
    const am = new AudioManager(game, new SaveManager());
    am.setMuted(true);
    am.playSfx('tower-fire-cannon');
    expect(playSpy).toHaveBeenCalledWith(expect.objectContaining({ volume: 0 }));
  });

  it('playSfx forwards detune and rate options', () => {
    const { game, playSpy } = makeGameWithSpy();
    const am = new AudioManager(game, new SaveManager());
    am.playSfx('enemy-hit', { detune: 25, rate: 1.1 });
    expect(playSpy).toHaveBeenCalledWith(expect.objectContaining({ detune: 25, rate: 1.1 }));
  });

  it('toggling mute updates volume on already-playing sounds', () => {
    const { game, fakeSound, setVolSpy } = makeGameWithSpy();
    const am = new AudioManager(game, new SaveManager());
    fakeSound.isPlaying = true;
    am.setMuted(true);
    expect(setVolSpy).toHaveBeenCalledWith(0);
    am.setMuted(false);
    expect(setVolSpy).toHaveBeenLastCalledWith(expect.any(Number));
  });
});

describe('AudioManager music', () => {
  function makeMusicGame() {
    const created = [];
    const sound = {
      sounds: [],
      remove(s) { s.stop(); sound.sounds.splice(sound.sounds.indexOf(s), 1); },
      add: vi.fn((key) => {
        const s = {
          key, isPlaying: false, __channel: 'music', volume: 0,
          play(opts = {}) { this.isPlaying = true; this.volume = opts.volume ?? 0; this.loop = opts.loop ?? false; },
          stop() { this.isPlaying = false; },
          setVolume(v) { this.volume = v; },
        };
        created.push(s);
        sound.sounds.push(s);
        return s;
      }),
    };
    return {
      game: {
        sound,
        registry: new Map(),
        cache: { audio: { has: () => true, remove() {} } },
      },
      created,
    };
  }

  it('playMusic(mapId) starts ambient at musicVol and combat at 0', () => {
    const { game, created } = makeMusicGame();
    const am = new AudioManager(game, new SaveManager());
    am.playMusic(0);
    const ambient = created.find(s => s.key === 'map-0-ambient');
    const combat  = created.find(s => s.key === 'map-0-combat');
    expect(ambient.isPlaying).toBe(true);
    expect(ambient.volume).toBeCloseTo(0.8 * 0.6); // master * music
    expect(combat.isPlaying).toBe(true);
    expect(combat.volume).toBe(0);
  });

  it("playMusic('menu') plays menu on the ambient slot at musicVol, no combat layer", () => {
    const { game, created } = makeMusicGame();
    const am = new AudioManager(game, new SaveManager());
    am.playMusic('menu');
    const menu   = created.find(s => s.key === 'menu');
    const combat = created.find(s => s.key === 'menu-combat');
    expect(menu).toBeDefined();
    expect(menu.isPlaying).toBe(true);
    expect(menu.loop).toBe(true);
    expect(menu.volume).toBeCloseTo(0.8 * 0.6); // master * music defaults
    expect(combat).toBeUndefined();
    expect(am._music.ambient).toBe(menu);
    expect(am._music.combat).toBeNull();
    expect(am._music.boss).toBeNull();
  });

  it("playMusic('menu') -> playMusic(0) stops menu and starts map-0 layers", () => {
    const { game, created } = makeMusicGame();
    const am = new AudioManager(game, new SaveManager());
    am.playMusic('menu');
    const menu = created.find(s => s.key === 'menu');
    expect(menu.isPlaying).toBe(true);
    am.playMusic(0);
    const ambient = created.find(s => s.key === 'map-0-ambient');
    const combat  = created.find(s => s.key === 'map-0-combat');
    expect(menu.isPlaying).toBe(false);
    expect(ambient.isPlaying).toBe(true);
    expect(combat.isPlaying).toBe(true);
    expect(am._music.ambient).toBe(ambient);
    expect(am._music.combat).toBe(combat);
  });

  it('setCombatActive(true) fades combat to musicVol over 1500ms', () => {
    const { game, created } = makeMusicGame();
    const am = new AudioManager(game, new SaveManager());
    am.playMusic(0);
    const combat = created.find(s => s.key === 'map-0-combat');
    am.setCombatActive(true);
    vi.advanceTimersByTime(1500);
    expect(combat.volume).toBeCloseTo(0.8 * 0.6, 2);
  });

  it('rapid setCombatActive toggles do not stack — last call wins', () => {
    const { game, created } = makeMusicGame();
    const am = new AudioManager(game, new SaveManager());
    am.playMusic(0);
    const combat = created.find(s => s.key === 'map-0-combat');
    am.setCombatActive(true);
    vi.advanceTimersByTime(500);
    am.setCombatActive(false);
    vi.advanceTimersByTime(1500);
    expect(combat.volume).toBeCloseTo(0, 2);
  });

  it('boss theme stops ambient and combat; setCombatActive becomes no-op', () => {
    const { game, created } = makeMusicGame();
    const am = new AudioManager(game, new SaveManager());
    am.playMusic(0);
    am.playMusic('boss-mid');
    const ambient = created.find(s => s.key === 'map-0-ambient');
    const combat  = created.find(s => s.key === 'map-0-combat');
    const boss    = created.find(s => s.key === 'boss-mid');
    expect(ambient.isPlaying).toBe(false);
    expect(combat.isPlaying).toBe(false);
    expect(boss.isPlaying).toBe(true);
    am.setCombatActive(true);
    expect(combat.isPlaying).toBe(false);
  });

  it('stopMusic fades both layers out over fadeMs', () => {
    const { game, created } = makeMusicGame();
    const am = new AudioManager(game, new SaveManager());
    am.playMusic(0);
    am.stopMusic(500);
    vi.advanceTimersByTime(500);
    const ambient = created.find(s => s.key === 'map-0-ambient');
    expect(ambient.isPlaying).toBe(false);
  });
});

describe('getOrCreateAudioManager — singleton', () => {
  it('returns the same instance across calls and stores it on game.registry', () => {
    const game = makeGame();
    const sm   = new SaveManager();
    const a    = getOrCreateAudioManager(game, sm);
    const b    = getOrCreateAudioManager(game, sm);
    expect(a).toBe(b);
    expect(game.registry.get('audio')).toBe(a);
  });
});

describe('AudioManager music — missing keys', () => {
  function makeGameWithMissingKeys(missingKeys) {
    const missing = new Set(missingKeys);
    const created = [];
    const sound = {
      sounds: [],
      add: vi.fn((key) => {
        const s = {
          key, isPlaying: false, __channel: 'music', volume: 0,
          play(opts = {}) { this.isPlaying = true; this.volume = opts.volume ?? 0; },
          stop() { this.isPlaying = false; },
          setVolume(v) { this.volume = v; },
        };
        created.push(s);
        sound.sounds.push(s);
        return s;
      }),
    };
    return {
      game: {
        sound,
        registry: new Map(),
        cache: { audio: { has: (key) => !missing.has(key), remove() {} } },
      },
      created,
    };
  }

  it('_addMusic returns null and warns once per missing key', () => {
    const { game } = makeGameWithMissingKeys(['map-0-ambient']);
    game.cache.audio.events = { on() {} };
    const am = new AudioManager(game, new SaveManager());
    am.loadAssets({ load: { audio() {}, on() {}, isLoading: () => false } });
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    const first  = am._addMusic('map-0-ambient');
    const second = am._addMusic('map-0-ambient');

    expect(first).toBeNull();
    expect(second).toBeNull();
    expect(warnSpy).toHaveBeenCalledOnce();
    expect(warnSpy.mock.calls[0][0]).toContain('map-0-ambient');

    warnSpy.mockRestore();
  });

  it('playMusic(id) does not throw when ambient and combat keys are missing', () => {
    const { game } = makeGameWithMissingKeys(['map-0-ambient', 'map-0-combat']);
    const am = new AudioManager(game, new SaveManager());
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    expect(() => am.playMusic(0)).not.toThrow();
    expect(am._music.ambient).toBeNull();
    expect(am._music.combat).toBeNull();

    warnSpy.mockRestore();
  });

  it('playMusic("boss-mid") does not throw when boss key is missing', () => {
    const { game } = makeGameWithMissingKeys(['boss-mid']);
    const am = new AudioManager(game, new SaveManager());
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    expect(() => am.playMusic('boss-mid')).not.toThrow();
    expect(am._music.boss).toBeNull();

    warnSpy.mockRestore();
  });
});

describe('AudioManager.loadAssets', () => {
  function boot() {
    const audio = vi.fn();
    const am = new AudioManager(makeGame(), new SaveManager());
    am.loadAssets({ load: { audio, on() {} } });
    return audio;
  }

  it('loads the menu track and every effect, and no other music', () => {
    const keys = boot().mock.calls.map(([key]) => key);
    expect(keys).toEqual(['menu', ...SFX_KEYS]);
  });

  it('loads music as an [ogg, mp3] fallback list', () => {
    expect(boot()).toHaveBeenCalledWith('menu', ['audio/music/menu.ogg', 'audio/music/menu.mp3']);
  });

  it('loads sfx keys as [ogg, mp3] fallback list', () => {
    const audio = boot();
    expect(audio).toHaveBeenCalledWith(
      'tower-fire-cannon',
      ['audio/sfx/tower-fire-cannon.ogg', 'audio/sfx/tower-fire-cannon.mp3'],
    );
    expect(audio).toHaveBeenCalledWith(
      'ui-click',
      ['audio/sfx/ui-click.ogg', 'audio/sfx/ui-click.mp3'],
    );
  });
});

// Loader, cache and sounds that follow Phaser 3's rules. `inflight` stands for
// Phaser's inflight and queue sets together: downloading or still decoding.
function makePhaser({ audioDisabled = false } = {}) {
  const cached = new Set(), list = new Set(), inflight = new Set();
  const onAdd = [], onComplete = [], downloads = [];
  let loading = false;
  const complete = () => { loading = false; onComplete.forEach(fn => fn()); };
  const take = (key) => { list.delete(key); inflight.add(key); downloads.push(key); };
  const settle = (key) => {
    if (!inflight.delete(key)) throw new Error(`"${key}" is not being loaded`);
  };
  const completeIfDone = () => { if (!list.size && !inflight.size) complete(); };

  const load = {
    audio(key) {
      if (audioDisabled || cached.has(key) || list.has(key)) return;
      if (loading && inflight.has(key)) return;
      list.add(key);
      if (loading) take(key); // a running loader picks new files up on its next update
    },
    start() {
      if (loading) return;
      loading = true;
      [...list].forEach(take);
      completeIfDone();
    },
    isLoading: () => loading,
    on(event, fn) { if (event === 'complete') onComplete.push(fn); },
  };

  const sounds = [];
  const sound = {
    sounds,
    add(key) {
      if (!cached.has(key)) throw new Error(`Audio key "${key}" not found in cache`);
      const alive = () => { if (s.destroyed) throw new TypeError(`sound "${key}" was destroyed`); };
      const s = { key, plays: [], isPlaying: false, volume: 1, destroyed: false,
        play(o) { alive(); this.plays.push(o); this.isPlaying = true; this.volume = o.volume; },
        stop() { this.isPlaying = false; },
        setVolume(v) { alive(); this.volume = v; } };
      sounds.push(s);
      return s;
    },
    remove(s) {
      const i = sounds.indexOf(s);
      if (i === -1) return false;
      s.stop();
      s.destroyed = true;
      sounds.splice(i, 1);
      return true;
    },
  };

  const cache = { audio: {
    has: k => cached.has(k),
    remove: k => { cached.delete(k); },
    events: { on: (e, fn, ctx) => { if (e === 'add') onAdd.push(fn.bind(ctx)); } },
  } };

  return {
    sound, cache, load, downloads, registry: new Map(),
    cachedKeys: () => [...cached].sort(),
    pending: () => [...inflight],
    playing: () => sounds.filter(s => s.isPlaying).map(s => s.key).sort(),
    find: key => sounds.find(s => s.key === key),
    arrive(...keys) {
      for (const key of keys) {
        settle(key);
        cached.add(key);
        onAdd.forEach(fn => fn({}, key, {}));
        completeIfDone();
      }
    },
    fail(key) { settle(key); completeIfDone(); },
    arriveAll() { this.arrive(...inflight); },
  };
}

const sorted = keys => [...keys].sort();
const MENU_CACHE = sorted(['menu', ...SFX_KEYS]);
const withSfx = (...music) => sorted([...SFX_KEYS, ...music]);

// Sounds load behind the menu, and music only when a map opens, so any of them
// can be asked for before it exists.
describe('AudioManager loading and releasing music', () => {
  let game, am, warn;

  // As Phaser runs AudioScene: preload, then the scene manager starts the loader.
  const startAudioScene = () => { am.loadAssets({ load: game.load }); game.load.start(); };
  const setup = (options) => {
    game = makePhaser(options);
    am = new AudioManager(game, new SaveManager());
  };
  const boot = () => { startAudioScene(); game.arriveAll(); am.playMusic('menu'); };
  const openMap = (id) => { am.playMusic(id); game.arriveAll(); };
  const leaveToMenu = () => { am.stopMusic(500); am.playMusic('menu'); vi.advanceTimersByTime(500); };
  const downloadsOf = key => game.downloads.filter(k => k === key).length;

  beforeEach(() => {
    warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    setup();
  });
  afterEach(() => warn.mockRestore());

  it('a sound effect that has not arrived is skipped, then plays once it has', () => {
    startAudioScene();
    expect(() => am.playSfx('ui-click')).not.toThrow();
    expect(game.sound.sounds).toEqual([]);
    game.arrive('ui-click');
    expect(game.sound.sounds).toEqual([]); // a late click sound is worse than none
    am.playSfx('ui-click');
    expect(game.playing()).toEqual(['ui-click']);
  });

  it('menu music starts when its track arrives, once', () => {
    startAudioScene();
    am.playMusic('menu');
    expect(game.playing()).toEqual([]);
    game.arrive('menu');
    expect(game.playing()).toEqual(['menu']);
    expect(game.sound.sounds[0].plays).toEqual([{ volume: am.getEffectiveVolume('music'), loop: true }]);
    am.playMusic('menu');
    expect(game.sound.sounds).toHaveLength(1);
    expect(downloadsOf('menu')).toBe(1);
  });

  it('a map asks for its own tracks, boss included, and each layer starts on arrival', () => {
    boot();
    am.playMusic(5);
    expect(sorted(game.pending())).toEqual(['boss-mid', 'map-5-ambient', 'map-5-combat']);
    expect(game.playing()).toEqual([]);
    game.arrive('map-5-combat');
    expect(game.playing()).toEqual(['map-5-combat']);
    expect(game.find('map-5-combat').volume).toBe(0);
    game.arriveAll();
    expect(game.playing()).toEqual(['map-5-ambient', 'map-5-combat']);
    expect(warn).not.toHaveBeenCalled();
  });

  it('map 4, whose waves send no titan, does not ask for the boss track', () => {
    boot();
    am.playMusic(4);
    expect(sorted(game.pending())).toEqual(['map-4-ambient', 'map-4-combat']);
  });

  it('a late combat layer is audible during combat', () => {
    boot();
    am.playMusic(1);
    am.setCombatActive(true);
    game.arrive('map-1-combat');
    expect(game.find('map-1-combat').volume).toBeCloseTo(am.getEffectiveVolume('music'));
    expect(am.getEffectiveVolume('music')).toBeGreaterThan(0);
  });

  it.each([['during', 0], ['after', 500]])(
    'a retry %s the fade keeps the map tracks and downloads nothing again', (_when, wait) => {
      boot();
      openMap(5);
      const old = game.find('map-5-ambient');
      am.stopMusic(500);
      vi.advanceTimersByTime(wait);
      am.playMusic(5);
      vi.advanceTimersByTime(500);
      expect(old.destroyed).toBe(true);
      expect(game.playing()).toEqual(['map-5-ambient', 'map-5-combat']);
      expect(game.cachedKeys()).toEqual(withSfx('menu', 'map-5-ambient', 'map-5-combat', 'boss-mid'));
      for (const key of ['map-5-ambient', 'map-5-combat', 'boss-mid']) expect(downloadsOf(key)).toBe(1);
      expect(game.sound.sounds).toHaveLength(2);
    });

  it('stopping the music alone releases nothing from the cache', () => {
    boot();
    openMap(0);
    am.stopMusic(500);
    vi.advanceTimersByTime(500);
    expect(game.sound.sounds).toEqual([]);
    expect(game.cachedKeys()).toEqual(withSfx('menu', 'map-0-ambient', 'map-0-combat'));
  });

  it('keeps the old tracks until their fade ends, then removes them', () => {
    boot();
    openMap(0);
    am.stopMusic(500);
    am.playMusic('menu');
    vi.advanceTimersByTime(450);
    expect(game.cachedKeys()).toEqual(withSfx('menu', 'map-0-ambient', 'map-0-combat'));
    expect(game.find('map-0-ambient').destroyed).toBe(false);
    vi.advanceTimersByTime(50);
    expect(game.cachedKeys()).toEqual(MENU_CACHE);
    expect(game.sound.sounds.map(s => s.key)).toEqual(['menu']);
  });

  it('removes the old tracks on takeover when their fade has already ended', () => {
    boot();
    openMap(9);
    am.stopMusic(500);
    vi.advanceTimersByTime(500);
    am.playMusic('menu'); // cached already, so no arrival or fade follows
    expect(game.cachedKeys()).toEqual(MENU_CACHE);
  });

  it('a track the player left before it arrived does not play, and leaves the cache', () => {
    boot();
    am.playMusic(0);
    leaveToMenu();
    game.arrive('map-0-ambient', 'map-0-combat');
    expect(game.playing()).toEqual(['menu']);
    expect(game.cachedKeys()).toEqual(MENU_CACHE);
  });

  it('leaving and re-entering during a download downloads once and plays', () => {
    boot();
    am.playMusic(0);
    leaveToMenu();
    am.playMusic(0);
    game.arriveAll();
    expect(downloadsOf('map-0-ambient')).toBe(1);
    expect(downloadsOf('map-0-combat')).toBe(1);
    expect(game.playing()).toEqual(['map-0-ambient', 'map-0-combat']);
  });

  it('a boss that spawns before its track arrives starts on arrival, alone', () => {
    boot();
    am.playMusic(5);
    am.playMusic('boss-mid');
    game.arrive('map-5-ambient', 'boss-mid', 'map-5-combat');
    expect(game.playing()).toEqual(['boss-mid']);
    expect(downloadsOf('boss-mid')).toBe(1);
    expect(warn).not.toHaveBeenCalled();
  });

  it('the boss switch keeps the map tracks cached for a retry', () => {
    boot();
    openMap(5);
    am.playMusic('boss-mid');
    expect(game.cachedKeys()).toEqual(withSfx('menu', 'map-5-ambient', 'map-5-combat', 'boss-mid'));
    expect(game.sound.sounds.map(s => s.key)).toEqual(['boss-mid']);
  });

  it('a boss track that never played leaves with its map', () => {
    boot();
    openMap(9);
    openMap(0);
    expect(game.cachedKeys()).toEqual(withSfx('menu', 'map-0-ambient', 'map-0-combat'));
  });

  it('carries on without a failed download and tries again on the next entry', () => {
    boot();
    am.playMusic(0);
    game.arrive('map-0-combat');
    game.fail('map-0-ambient');
    expect(game.playing()).toEqual(['map-0-combat']);
    leaveToMenu();
    am.playMusic(0);
    game.arriveAll();
    expect(downloadsOf('map-0-ambient')).toBe(2);
    expect(game.playing()).toEqual(['map-0-ambient', 'map-0-combat']);
    expect(warn).not.toHaveBeenCalled();
  });

  it('tries a failed menu track again', () => {
    startAudioScene();
    am.playMusic('menu');
    game.fail('menu');
    game.arriveAll();
    am.playMusic('menu');
    game.arriveAll();
    expect(game.playing()).toEqual(['menu']);
  });

  it('one decode that never answers does not block later tracks', () => {
    boot();
    am.playMusic(0);
    game.arrive('map-0-combat'); // map-0-ambient never answers
    leaveToMenu();
    am.playMusic(1);
    game.arrive('map-1-ambient', 'map-1-combat');
    expect(game.playing()).toEqual(['map-1-ambient', 'map-1-combat']);
    expect(game.pending()).toEqual(['map-0-ambient']);
  });

  it('a map opened before AudioScene started loads its tracks once the loader exists', () => {
    am.playMusic(0);
    expect(warn).not.toHaveBeenCalled();
    startAudioScene();
    game.arriveAll();
    expect(game.playing()).toEqual(['map-0-ambient', 'map-0-combat']);
  });

  it('warns once about music nothing is going to deliver', () => {
    setup({ audioDisabled: true });
    startAudioScene();
    am.playMusic(0);
    am.playMusic(0);
    expect(warn.mock.calls.map(([m]) => m)).toEqual([
      expect.stringContaining('map-0-ambient'), expect.stringContaining('map-0-combat'),
    ]);
  });

  it('volume and mute reach every playing track, faded-out ones included', () => {
    boot();
    openMap(0);
    am.setCombatActive(true);
    vi.advanceTimersByTime(1500);
    am.setMasterVolume(0.5);
    expect(game.sound.sounds.map(s => s.volume)).toEqual([0.3, 0.3]);
    am.stopMusic(500);
    openMap(1);
    am.setMuted(true);
    expect(game.sound.sounds.map(s => s.volume)).toEqual([0, 0, 0, 0]);
    vi.advanceTimersByTime(500);
    expect(() => am.setMuted(false)).not.toThrow();
    expect(game.sound.sounds).toHaveLength(2);
  });

  describe('settings changed while music fades', () => {
    const FULL = 0.8 * 0.6; // default master x music
    const volumeOf = key => game.find(key).volume;
    // Every 50 ms step, so a single stale write is caught.
    const volumesDuring = (key, ms) => Array.from({ length: ms / 50 }, () => {
      vi.advanceTimersByTime(50);
      return volumeOf(key);
    });
    const allZero = n => Array(n).fill(0);

    beforeEach(() => { boot(); openMap(0); });

    it('mute during the fade into combat stays silent to the end', () => {
      am.setCombatActive(true);
      vi.advanceTimersByTime(500);
      expect(volumeOf('map-0-combat')).toBeGreaterThan(0);
      am.setMuted(true);
      expect(volumesDuring('map-0-combat', 1500)).toEqual(allZero(30));
      expect(volumeOf('map-0-ambient')).toBe(0);
    });

    it('unmute during a fade carries on from where the fade has got to', () => {
      am.setMuted(true);
      am.setCombatActive(true);
      vi.advanceTimersByTime(750);
      am.setMuted(false);
      expect(volumeOf('map-0-combat')).toBeCloseTo(FULL / 2);
      vi.advanceTimersByTime(750);
      expect(volumeOf('map-0-combat')).toBeCloseTo(FULL);
    });

    it('a volume change during a fade applies in proportion and sets where it ends', () => {
      am.setCombatActive(true);
      vi.advanceTimersByTime(750);
      am.setMusicVolume(0.2);
      expect(volumeOf('map-0-combat')).toBeCloseTo(0.8 * 0.2 / 2);
      vi.advanceTimersByTime(750);
      expect(volumeOf('map-0-combat')).toBeCloseTo(0.8 * 0.2);
    });

    it('mute during the fade out of combat stays silent, and unmute does not bring the track back', () => {
      am.setCombatActive(true);
      vi.advanceTimersByTime(1500);
      am.setCombatActive(false);
      vi.advanceTimersByTime(500);
      am.setMuted(true);
      expect(volumesDuring('map-0-combat', 1500)).toEqual(allZero(30));
      am.setMuted(false);
      expect(volumeOf('map-0-combat')).toBe(0);
      expect(volumeOf('map-0-ambient')).toBeCloseTo(FULL);
    });

    it('mute while leaving a map silences the old track, which is still removed', () => {
      const old = game.find('map-0-ambient');
      am.stopMusic(500);
      vi.advanceTimersByTime(200);
      am.setMuted(true);
      expect(volumesDuring('map-0-ambient', 250)).toEqual(allZero(5));
      am.setMuted(false);
      expect(old.volume).toBeCloseTo(FULL * 0.1); // no jump back to full
      vi.advanceTimersByTime(50);
      expect(old.destroyed).toBe(true);
      expect(game.sound.sounds).toEqual([]);
    });
  });

  it('after several maps and back, the cache and sound list are the menu\'s size', () => {
    boot();
    for (const id of [0, 4, 9, 2]) {
      openMap(id);
      leaveToMenu();
      expect(game.cachedKeys()).toEqual(MENU_CACHE);
      expect(game.sound.sounds.map(s => s.key)).toEqual(['menu']);
    }
  });
});
