import { HEROES } from '../data/heroes.js';
import { UPGRADES } from '../data/upgrades.js';
import { sanitizeRecord } from './runRecord.js';

const PREFIX = 'LL1.';
// Far above any real save; bounds the work done on pasted text.
const MAX_LENGTH = 20000;
const UPGRADE_IDS = new Set(UPGRADES.map((u) => u.id));
const HERO_IDS = Object.keys(HEROES);
const BEAT_ID = /^[a-z0-9_]{1,64}$/i;

export const STAT_KEYS = ['kills', 'gamesPlayed', 'victories', 'defeats', 'bestWave'];

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

export function encodeProgress(progress) {
  // btoa takes one byte per character, so go through UTF-8 first.
  const bytes = new TextEncoder().encode(JSON.stringify(progress));
  const binary = Array.from(bytes, (b) => String.fromCharCode(b)).join('');
  return PREFIX + btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function parseCode(text) {
  if (typeof text !== 'string') return null;
  const code = text.replace(/\s+/g, '');
  if (code.length > MAX_LENGTH || !code.startsWith(PREFIX)) return null;
  const body = code.slice(PREFIX.length);
  // atob also accepts + / and =, which are not part of the format.
  if (!/^[A-Za-z0-9_-]+$/.test(body)) return null;
  try {
    const binary = atob(body.replace(/-/g, '+').replace(/_/g, '/'));
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  } catch (_) {
    return null;
  }
}

// Every field is rebuilt from known keys, so nothing else in a code can reach storage.
function cleanProgress(raw, mapCount) {
  const records = Array.isArray(raw.records) && raw.records.length === mapCount
    ? raw.records.map(sanitizeRecord)
    : new Array(mapCount).fill(null);
  const upgrades = Array.isArray(raw.upgrades)
    ? [...new Set(raw.upgrades.filter((id) => UPGRADE_IDS.has(id)))]
    : [];
  const stats = Object.fromEntries(STAT_KEYS.map((key) => {
    const value = raw.stats?.[key];
    return [key, Number.isFinite(value) && value >= 0 ? value : 0];
  }));
  const beats = isObject(raw.seenStoryBeats) ? Object.entries(raw.seenStoryBeats) : [];

  return {
    version:        raw.version,
    maps:           raw.maps.map((s) => Math.min(3, Math.max(0, s))),
    records,
    upgrades,
    stats,
    // Compared by identity: indexing HEROES would accept "toString" and can throw on objects.
    selectedHeroId: HERO_IDS.includes(raw.selectedHeroId) ? raw.selectedHeroId : 'rael',
    seenStoryBeats: Object.fromEntries(
      beats.filter(([id, seen]) => seen === true && id !== '__proto__' && BEAT_ID.test(id)),
    ),
  };
}

export function decodeProgress(text, { maxVersion, mapCount }) {
  const invalid = { ok: false, reason: 'invalid' };
  const raw = parseCode(text);
  if (!isObject(raw) || !Number.isInteger(raw.version) || raw.version < 1) return invalid;
  // Before the shape checks: a newer format may differ in shape and should still say "newer".
  if (raw.version > maxVersion) return { ok: false, reason: 'newer' };
  const { maps } = raw;
  if (!Array.isArray(maps) || maps.length !== mapCount || !maps.every(Number.isInteger)) return invalid;
  return { ok: true, progress: cleanProgress(raw, mapCount) };
}
