import { HEROES } from '../data/heroes.js';
import { sanitizeRecord, mergeRecord } from './runRecord.js';
import { migrateGraphicsSetting } from './graphicsQuality.js';
import { encodeProgress, decodeProgress, STAT_KEYS } from './saveCode.js';

const STORAGE_KEY = 'lastlight_save';
const LEGACY_KEY  = 'lastlight_progress';
const MAP_COUNT   = 10;
const VERSION     = 5;

function defaultSettings() {
  return { masterVol: 0.8, sfxVol: 1.0, musicVol: 0.6, muted: false, ambientMotion: null, graphics: 'auto', autoSend: true };
}

function freshEnvelope() {
  return {
    version:        VERSION,
    maps:           new Array(MAP_COUNT).fill(0),
    upgrades:       [],
    stats:          Object.fromEntries(STAT_KEYS.map((key) => [key, 0])),
    settings:       defaultSettings(),
    selectedHeroId: 'rael',
    seenStoryBeats: {},
    records:        new Array(MAP_COUNT).fill(null),
  };
}

// What a save code carries and a reset clears; settings belong to the device.
function progressOf({ maps, records, upgrades, stats, selectedHeroId, seenStoryBeats }) {
  return { version: VERSION, maps, records, upgrades, stats, selectedHeroId, seenStoryBeats };
}

const CMD_TO_RAEL = {
  'cmd_battle_hardened': 'rael_hp',
  'cmd_veteran':         'rael_veteran',
  'cmd_rapid_redeploy':  'rael_rapid_redeploy',
  'cmd_elite':           'rael_elite',
};

function migrateV2toV3(env) {
  return {
    ...env,
    version:        3,
    upgrades:       (env.upgrades || []).map(id => CMD_TO_RAEL[id] ?? id),
    selectedHeroId: env.selectedHeroId ?? 'rael',
  };
}

function migrateV3toV4(env) {
  return {
    ...env,
    version:        4,
    seenStoryBeats: env.seenStoryBeats ?? {},
  };
}

function migrateV4toV5(env) {
  return {
    ...env,
    version: 5,
    records: new Array(MAP_COUNT).fill(null),
  };
}

export class SaveManager {
  constructor() {
    this._data = this._load();
  }

  _load() {
    // 1. Current versioned envelope
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.maps) && parsed.maps.length === MAP_COUNT
            && (parsed.version === 1 || parsed.version === 2 || parsed.version === 3 || parsed.version === 4 || parsed.version === 5)) {
          let normalized = this._normalize(parsed);
          if (parsed.version === 1) {
            normalized = migrateV4toV5(migrateV3toV4(migrateV2toV3({ ...normalized, version: 2 })));
            localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
          } else if (parsed.version === 2) {
            normalized = migrateV4toV5(migrateV3toV4(migrateV2toV3(normalized)));
            localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
          } else if (parsed.version === 3) {
            normalized = migrateV4toV5(migrateV3toV4(normalized));
            localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
          } else if (parsed.version === 4) {
            normalized = migrateV4toV5(normalized);
            localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
          }
          return normalized;
        }
        if (parsed && typeof parsed.version === 'number' && parsed.version > VERSION
            && Array.isArray(parsed.maps) && parsed.maps.length === MAP_COUNT) {
          console.warn(
            `SaveManager: encountered future save version ${parsed.version}; loading as-is, fields may be ignored.`,
          );
          return this._normalize(parsed);
        }
      }
    } catch (_) { /* fall through to migration / fresh */ }

    // 2. Legacy bare-array migration
    try {
      const legacy = localStorage.getItem(LEGACY_KEY);
      if (legacy) {
        const arr = JSON.parse(legacy);
        if (Array.isArray(arr) && arr.length === MAP_COUNT) {
          const env = freshEnvelope();
          env.maps = arr.slice();
          localStorage.setItem(STORAGE_KEY, JSON.stringify(env));
          localStorage.removeItem(LEGACY_KEY);
          return env;
        }
      }
    } catch (_) { /* fall through to fresh */ }

    // 3. Fresh
    const fresh = freshEnvelope();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    return fresh;
  }

  _normalize(parsed) {
    const env = freshEnvelope();
    env.maps     = parsed.maps.slice();
    env.upgrades = Array.isArray(parsed.upgrades) ? parsed.upgrades.slice() : [];
    if (parsed.stats && typeof parsed.stats === 'object') {
      env.stats = { ...env.stats, ...parsed.stats };
    }
    if (parsed.settings && typeof parsed.settings === 'object' && !Array.isArray(parsed.settings)) {
      env.settings = { ...env.settings, ...parsed.settings };
    }
    // The old mapGrade boolean folds into `graphics`; the version stays 5 because
    // load already merges settings over the defaults.
    env.settings.graphics = migrateGraphicsSetting(parsed.settings);
    delete env.settings.mapGrade;
    if (typeof parsed.selectedHeroId === 'string') env.selectedHeroId = parsed.selectedHeroId;
    if (parsed.seenStoryBeats && typeof parsed.seenStoryBeats === 'object'
        && !Array.isArray(parsed.seenStoryBeats)) {
      env.seenStoryBeats = { ...parsed.seenStoryBeats };
    }
    if (Array.isArray(parsed.records) && parsed.records.length === MAP_COUNT) {
      env.records = parsed.records.map(sanitizeRecord);
    }
    return env;
  }

  // Several instances share one storage key (boot registry, GameScene, MapSelectScene);
  // re-read before patching so a stale snapshot never overwrites another instance's save,
  // and before reading: the boot registry instance outlives every level, so its snapshot goes stale.
  _refresh() {
    this._data = this._load();
  }

  _save() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(this._data));
  }

  // ─── Map stars ───
  getStars(mapId) {
    this._refresh();
    return this._data.maps[mapId] ?? 0;
  }

  setStars(mapId, stars) {
    this._refresh();
    if (stars > this._data.maps[mapId]) {
      this._data.maps[mapId] = stars;
      this._save();
    }
  }

  isUnlocked(mapId) {
    this._refresh();
    if (mapId === 0) return true;
    return this._data.maps[mapId - 1] > 0;
  }

  getTotalStars() {
    this._refresh();
    return this._data.maps.reduce((sum, s) => sum + s, 0);
  }

  // ─── Best records ───
  getRecord(mapId) {
    this._refresh();
    const r = this._data.records[mapId];
    return r ? { ...r } : null;
  }

  recordRun(mapId, run) {
    // An id outside the table would grow `records`, and the next load's length check nulls them all.
    if (!Number.isInteger(mapId) || mapId < 0 || mapId >= MAP_COUNT) {
      return { newBest: { livesLost: false, time: false } };
    }
    this._refresh();
    const { record, newBest } = mergeRecord(this._data.records[mapId], run);
    // Skip the write when nothing improved: first-ever values set a record without a NEW BEST flag.
    const prev = this._data.records[mapId];
    if (JSON.stringify(record) !== JSON.stringify(prev)) {
      this._data.records[mapId] = record;
      this._save();
    }
    return { newBest };
  }

  // ─── Upgrades ───
  getPurchasedUpgrades() {
    this._refresh();
    return this._data.upgrades.slice();
  }

  setPurchasedUpgrades(ids) {
    this._refresh();
    this._data.upgrades = ids.slice();
    this._save();
  }

  // ─── Stats ───
  getStats() {
    this._refresh();
    return { ...this._data.stats };
  }

  setStats(stats) {
    this._refresh();
    this._data.stats = { ...this._data.stats, ...stats };
    this._save();
  }

  // ─── Settings ───
  getSettings() {
    this._refresh();
    return { ...this._data.settings };
  }

  setSettings(partial) {
    this._refresh();
    this._data.settings = { ...this._data.settings, ...partial };
    this._save();
  }

  // ─── Hero selection ───
  getSelectedHero() {
    this._refresh();
    const id = this._data.selectedHeroId;
    return (id && HEROES[id]) ? id : 'rael';
  }

  setSelectedHero(id) {
    if (!HEROES[id]) return;
    this._refresh();
    this._data.selectedHeroId = id;
    this._save();
  }

  isHeroUnlocked(heroId) {
    const def = HEROES[heroId];
    if (!def) return false;
    if (def.unlockMapAfter == null) return true;
    return this.getStars(def.unlockMapAfter) > 0;
  }

  // ─── Story beats ───
  hasSeenBeat(id) {
    this._refresh();
    return !!this._data.seenStoryBeats[id];
  }

  markBeatSeen(id) {
    this._refresh();
    if (this._data.seenStoryBeats[id]) return;
    this._data.seenStoryBeats[id] = true;
    this._save();
  }

  getSeenBeats() {
    this._refresh();
    return { ...this._data.seenStoryBeats };
  }

  // ─── Save codes and reset ───
  exportCode() {
    this._refresh();
    return encodeProgress(progressOf(this._data));
  }

  readCode(text) {
    const result = decodeProgress(text, { maxVersion: VERSION, mapCount: MAP_COUNT });
    if (!result.ok) return result;
    const { maps } = result.progress;
    return {
      ok:          true,
      stars:       maps.reduce((sum, s) => sum + s, 0),
      mapsCleared: maps.filter((s) => s > 0).length,
      progress:    result.progress,
    };
  }

  replaceProgress(progress) {
    const previous = this._data;
    try {
      this._refresh();
      this._data = { ...this._data, ...progressOf(progress) };
      this._save();
      return true;
    } catch (_) {
      // Storage full or blocked: the old save is still there, so keep showing it.
      this._data = previous;
      return false;
    }
  }

  resetProgress() {
    return this.replaceProgress(freshEnvelope());
  }
}
