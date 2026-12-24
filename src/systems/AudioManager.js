import { BOSS_MUSIC, musicKeysFor } from '../data/music.js';

const DEBOUNCE_MS = 300;
const BOSS_TRACKS = new Set(Object.values(BOSS_MUSIC));

export const SFX_KEYS = [
  'tower-fire-archer', 'tower-fire-cannon', 'tower-fire-mage',
  'tower-fire-ice', 'tower-fire-sniper', 'tower-fire-barracks',
  'tower-place', 'tower-upgrade', 'tower-sell',
  'enemy-hit', 'enemy-death-small', 'enemy-death-large',
  'hero-attack', 'hero-death', 'hero-respawn',
  'hero-overcharge', 'hero-airstrike', 'hero-emp',
  'wave-start', 'life-lost', 'victory', 'defeat', 'ui-click',
];

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

export function getOrCreateAudioManager(game, saveManager) {
  let am = game.registry.get('audio');
  if (!am) {
    am = new AudioManager(game, saveManager);
    game.registry.set('audio', am);
  }
  return am;
}

export class AudioManager {
  constructor(game, saveManager) {
    this._game        = game;
    this._save        = saveManager;
    this._sfxCache    = new Map(); // key -> Phaser.Sound.BaseSound
    this._music = { ambient: null, combat: null, boss: null, combatActive: false };
    // Layer -> key asked for. A track still loading starts from here when it arrives.
    this._wanted = {};
    this._loader = null; // AudioScene's; null until that scene has started
    this._mapKeys = []; // tracks of the menu or map that took over last
    this._requested = new Set(); // every track ever asked for: what may need releasing
    this._fadeTimers = new Set();
    this._settings    = saveManager.getSettings();
    this._pendingSave = null;
    this._saveTimer   = null;
  }

  // Public getters
  getSettings() {
    return { ...this._settings };
  }

  getEffectiveVolume(channel) {
    if (this._settings.muted) return 0;
    const ch = channel === 'music' ? this._settings.musicVol : this._settings.sfxVol;
    return this._settings.masterVol * ch;
  }

  // Setters
  setMasterVolume(v) { this._setField('masterVol', clamp(v, 0, 1)); }
  setSfxVolume(v)    { this._setField('sfxVol',    clamp(v, 0, 1)); }
  setMusicVolume(v)  { this._setField('musicVol',  clamp(v, 0, 1)); }
  setMuted(v)        { this._setField('muted',     Boolean(v)); }

  // Runs in AudioScene, behind the menu: until a file arrives its key is missing.
  // The scene's loader is kept so that map music can be asked for later.
  loadAssets(scene) {
    this._loader = scene.load;
    this._game.cache.audio.events.on('add', this._onAudioAdded, this);
    this._requestMusic('menu'); // heard first
    for (const key of SFX_KEYS) {
      scene.load.audio(key, [`audio/sfx/${key}.ogg`, `audio/sfx/${key}.mp3`]);
    }
    for (const key of this._mapKeys) this._requestMusic(key); // a map opened before this scene
  }

  playSfx(key, opts = {}) {
    let sound = this._sfxCache.get(key);
    if (!sound) {
      // Phaser throws on a missing key; one that is still loading is just silent.
      if (!this._game.cache.audio.has(key)) return;
      sound = this._game.sound.add(key);
      this._sfxCache.set(key, sound);
    }
    const volume = this.getEffectiveVolume('sfx') * (opts.volume ?? 1);
    sound.play({ ...opts, volume });
  }

  // Internal
  _setField(name, value) {
    this._settings[name] = value;
    this._reapplyActiveVolumes();
    this._pendingSave = { ...(this._pendingSave || {}), [name]: value };
    this._scheduleSave();
  }

  _reapplyActiveVolumes() {
    const sfxVol   = this.getEffectiveVolume('sfx');
    const musicVol = this.getEffectiveVolume('music');
    for (const s of this._game.sound.sounds) {
      if (!s.isPlaying) continue;
      if (s.__channel === 'music') {
        if (s === this._music.combat && !this._music.combatActive) {
          s.setVolume(0);
        } else {
          s.setVolume(musicVol);
        }
      } else {
        s.setVolume(sfxVol);
      }
    }
  }

  _scheduleSave() {
    if (this._saveTimer) clearTimeout(this._saveTimer);
    this._saveTimer = setTimeout(() => {
      if (this._pendingSave) {
        this._save.setSettings(this._pendingSave);
        this._pendingSave = null;
      }
      this._saveTimer = null;
    }, DEBOUNCE_MS);
  }

  // Music
  playMusic(id) {
    // A boss track belongs to the map already open, so it does not take over.
    const isBoss = BOSS_TRACKS.has(id);
    const keys = isBoss ? [id] : musicKeysFor(id);
    if (!isBoss) this._mapKeys = keys;
    for (const key of keys) this._requestMusic(key);
    this._loader?.start(); // does nothing while the loader is already running
    this._switchLayers(id);
    this._releaseUnusedMusic();
  }

  // Phaser ignores a key that is already cached or on its way.
  _requestMusic(key) {
    this._requested.add(key);
    this._loader?.audio(key, [`audio/music/${key}.ogg`, `audio/music/${key}.mp3`]);
  }

  // A decoded track is large: drop those of maps the player has left. One still
  // fading out is kept, and dropped when its sound is removed.
  _releaseUnusedMusic() {
    const inUse = new Set(this._game.sound.sounds.map(s => s.key));
    for (const key of this._requested) {
      if (key === 'menu' || this._mapKeys.includes(key) || inUse.has(key)) continue;
      this._game.cache.audio.remove(key);
    }
  }

  _switchLayers(id) {
    if (BOSS_TRACKS.has(id)) {
      this._stopLayers();
      this._startLayer('boss', id);
      return;
    }
    if (id === 'menu') {
      // Already the menu track: leave it running rather than restart it from 0.
      const cur = this._music.ambient;
      if (cur?.key === 'menu' && cur.isPlaying) return;
      this._stopLayers();
      this._music.combatActive = false;
      this._startLayer('ambient', 'menu');
      return;
    }
    this._stopLayers();
    this._music.combatActive = false;
    this._startLayer('ambient', `map-${id}-ambient`);
    this._startLayer('combat', `map-${id}-combat`);
  }

  _startLayer(layer, key) {
    this._wanted[layer] = key;
    const sound = this._addMusic(key);
    this._music[layer] = sound;
    const silent = layer === 'combat' && !this._music.combatActive;
    if (sound) sound.play({ volume: silent ? 0 : this.getEffectiveVolume('music'), loop: true });
  }

  _onAudioAdded(_cache, key) {
    for (const [layer, wanted] of Object.entries(this._wanted)) {
      if (wanted === key && !this._music[layer]) this._startLayer(layer, key);
    }
    this._releaseUnusedMusic(); // the player may have left while it was on its way
  }

  setCombatActive(active) {
    if (this._music.boss) return;
    this._music.combatActive = Boolean(active); // kept for a combat track still loading
    if (!this._music.combat) return;
    const target = active ? this.getEffectiveVolume('music') : 0;
    this._fadeTo(this._music.combat, target, 1500);
  }

  stopMusic(fadeMs = 500) {
    this._wanted = {};
    for (const k of ['ambient', 'combat', 'boss']) {
      const s = this._music[k];
      if (!s) continue;
      this._fadeTo(s, 0, fadeMs, () => {
        this._game.sound.remove(s); // stops and destroys it; stop() alone keeps the track alive
        this._releaseUnusedMusic();
      });
    }
    this._music = { ambient: null, combat: null, boss: null, combatActive: false };
  }

  _stopLayers() {
    this._wanted = {};
    for (const k of ['ambient', 'combat', 'boss']) {
      const s = this._music[k];
      if (s) {
        if (s.__fadeTimer) {
          clearInterval(s.__fadeTimer);
          this._fadeTimers.delete(s.__fadeTimer);
          s.__fadeTimer = null;
        }
        this._game.sound.remove(s);
      }
      this._music[k] = null;
    }
  }

  _addMusic(key) {
    if (!this._game.cache.audio.has(key)) {
      // Still on its way, or waiting for the loader: _onAudioAdded starts it.
      if (!this._loader || this._loader.isLoading()) return null;
      if (!this._missingMusicWarned) this._missingMusicWarned = new Set();
      if (!this._missingMusicWarned.has(key)) {
        console.warn(`[AudioManager] music key "${key}" not found in cache — skipping`);
        this._missingMusicWarned.add(key);
      }
      return null;
    }
    const sound = this._game.sound.add(key);
    sound.__channel = 'music';
    return sound;
  }

  _fadeTo(sound, targetVol, durationMs, onDone) {
    if (sound.__fadeTimer) {
      clearInterval(sound.__fadeTimer);
      sound.__fadeTimer = null;
    }
    const steps   = Math.max(1, Math.round(durationMs / 50));
    const start   = sound.volume ?? 0;
    const delta   = (targetVol - start) / steps;
    let   i       = 0;
    const timer = setInterval(() => {
      i++;
      const v = i >= steps ? targetVol : start + delta * i;
      sound.setVolume(v);
      if (i >= steps) {
        clearInterval(timer);
        sound.__fadeTimer = null;
        this._fadeTimers.delete(timer);
        if (onDone) onDone();
      }
    }, 50);
    sound.__fadeTimer = timer;
    this._fadeTimers.add(timer);
  }
}
