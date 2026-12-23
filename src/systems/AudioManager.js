const DEBOUNCE_MS = 300;

export const SFX_KEYS = [
  'tower-fire-archer', 'tower-fire-cannon', 'tower-fire-mage',
  'tower-fire-ice', 'tower-fire-sniper', 'tower-fire-barracks',
  'tower-place', 'tower-upgrade', 'tower-sell',
  'enemy-hit', 'enemy-death-small', 'enemy-death-large',
  'hero-attack', 'hero-death', 'hero-respawn',
  'hero-overcharge', 'hero-airstrike', 'hero-emp',
  'wave-start', 'life-lost', 'victory', 'defeat', 'ui-click',
];

export const MUSIC_KEYS = [
  ...Array.from({ length: 10 }, (_, i) => `map-${i}-ambient`),
  ...Array.from({ length: 10 }, (_, i) => `map-${i}-combat`),
  'boss-mid', 'boss-final', 'menu',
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
    this._loading = false;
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

  // Runs in AudioScene, behind the menu: until it completes, any key may be missing.
  loadAssets(scene) {
    this._loading = true;
    scene.load.once('complete', () => { this._loading = false; });
    this._game.cache.audio.events.on('add', this._onAudioAdded, this);
    scene.load.audio('menu', ['audio/music/menu.ogg', 'audio/music/menu.mp3']); // heard first
    for (const key of SFX_KEYS) {
      scene.load.audio(key, [`audio/sfx/${key}.ogg`, `audio/sfx/${key}.mp3`]);
    }
    for (const key of MUSIC_KEYS) {
      if (key === 'menu') continue;
      scene.load.audio(key, [`audio/music/${key}.ogg`, `audio/music/${key}.mp3`]);
    }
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
    if (id === 'boss-mid' || id === 'boss-final') {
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
      this._fadeTo(s, 0, fadeMs, () => { s.stop(); });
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
        s.stop();
      }
      this._music[k] = null;
    }
  }

  _addMusic(key) {
    if (!this._game.cache.audio.has(key)) {
      if (this._loading) return null; // expected; _onAudioAdded starts it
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
