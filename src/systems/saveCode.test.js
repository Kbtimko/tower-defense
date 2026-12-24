import { encodeProgress, decodeProgress, STAT_KEYS } from './saveCode.js';

const OPTS = { maxVersion: 5, mapCount: 10 };

const full = () => ({
  version: 5,
  maps: [3, 2, 1, 0, 0, 0, 0, 0, 0, 0],
  records: [{ livesLost: 1, timeMs: 90000 }, ...new Array(9).fill(null)],
  upgrades: ['rael_hp', 'log_supply_cache'],
  stats: { kills: 9, gamesPlayed: 4, victories: 3, defeats: 1, bestWave: 7 },
  selectedHeroId: 'engineer',
  seenStoryBeats: { campaign_intro: true, brief_outpost_sigma: true },
});

// Builds codes the encoder would never produce, so each rule is hit on its own.
const rawCode = (json) => `LL1.${Buffer.from(json, 'utf8').toString('base64url')}`;
const codeWith = (patch) => rawCode(JSON.stringify({ ...full(), ...patch }));
const decoded = (patch) => decodeProgress(codeWith(patch), OPTS).progress;

const INVALID = { ok: false, reason: 'invalid' };

// Two bytes over a multiple of 3 takes exactly one "=", which atob would accept.
const paddedCode = () => {
  const json = JSON.stringify(full());
  return `${rawCode(json + ' '.repeat((5 - (json.length % 3)) % 3))}=`;
};

// A complete save with one broken byte in an ignored field: only strict UTF-8 decoding rejects it.
const badUtf8Code = () => {
  const bytes = Buffer.from(JSON.stringify({ ...full(), note: '?' }));
  bytes[bytes.indexOf('?')] = 0xff;
  return `LL1.${bytes.toString('base64url')}`;
};

describe('saveCode — round trip', () => {
  it('a full progress object survives unchanged', () => {
    const code = encodeProgress(full());
    expect(code).toMatch(/^LL1\.[A-Za-z0-9_-]+$/);
    expect(decodeProgress(code, OPTS)).toEqual({ ok: true, progress: full() });
  });

  it('whitespace and newlines anywhere in the code are ignored', () => {
    const code = encodeProgress(full());
    const wrapped = `  ${code.slice(0, 2)}\r\n${code.slice(2, 40)} \t${code.slice(40)}\n`;
    expect(decodeProgress(wrapped, OPTS)).toEqual({ ok: true, progress: full() });
  });

  it('non-Latin text does not throw while encoding', () => {
    const code = encodeProgress({ ...full(), selectedHeroId: 'Ω—漢' });
    expect(decodeProgress(code, OPTS).progress.selectedHeroId).toBe('rael');
  });
});

describe('saveCode — rejected codes', () => {
  const good = encodeProgress(full());

  it.each([
    ['a number', 42],
    ['null', null],
    ['undefined', undefined],
    ['an object', { toString: () => good }],
    ['empty text', ''],
    ['the wrong prefix', `LL2.${good.slice(4)}`],
    ['no body', 'LL1.'],
    ['characters outside base64url', `${good}!`],
    ['impossible base64 length', 'LL1.a'],
    ['correctly padded base64', paddedCode()],
    ['bytes that are not UTF-8', badUtf8Code()],
    ['text that is not JSON', rawCode('{nope')],
    ['JSON null', rawCode('null')],
    ['a JSON array', rawCode('[1]')],
    ['no version', codeWith({ version: undefined })],
    ['a string version', codeWith({ version: '5' })],
    ['a fractional version', codeWith({ version: 4.5 })],
    ['version 0', codeWith({ version: 0 })],
    ['no maps', codeWith({ maps: undefined })],
    ['maps that is not an array', codeWith({ maps: { length: 10 } })],
    ['nine maps', codeWith({ maps: new Array(9).fill(0) })],
    ['eleven maps', codeWith({ maps: new Array(11).fill(0) })],
    ['a fractional star', codeWith({ maps: [1.5, 0, 0, 0, 0, 0, 0, 0, 0, 0] })],
    ['a string star', codeWith({ maps: ['3', 0, 0, 0, 0, 0, 0, 0, 0, 0] })],
    ['a null star', codeWith({ maps: [null, 0, 0, 0, 0, 0, 0, 0, 0, 0] })],
  ])('%s is invalid', (_name, input) => {
    expect(decodeProgress(input, OPTS)).toEqual(INVALID);
  });

  it('20,000 characters are accepted and longer is not', () => {
    // Trailing JSON spaces pad the code to an exact length without changing its meaning.
    const codeOfLength = (length) => {
      for (let pad = 14000; pad < 16000; pad++) {
        const code = rawCode(JSON.stringify(full()) + ' '.repeat(pad));
        if (code.length === length) return code;
      }
      throw new Error(`no padding gives ${length}`);
    };
    expect(decodeProgress(codeOfLength(20000), OPTS).ok).toBe(true);
    expect(decodeProgress(codeOfLength(20002), OPTS)).toEqual(INVALID);
  });

  it('a version above the current one is newer, even when its shape differs', () => {
    expect(decodeProgress(codeWith({ version: 6 }), OPTS)).toEqual({ ok: false, reason: 'newer' });
    expect(decodeProgress(codeWith({ version: 6, maps: [] }), OPTS)).toEqual({ ok: false, reason: 'newer' });
  });

  it('older integer versions are accepted', () => {
    for (const version of [1, 4]) expect(decodeProgress(codeWith({ version }), OPTS).ok).toBe(true);
  });
});

describe('saveCode — cleaning', () => {
  it('stars are clamped to 0-3', () => {
    expect(decoded({ maps: [99, -1, 3, 0, 1, 2, 4, 0, 0, 0] }).maps).toEqual([3, 0, 3, 0, 1, 2, 3, 0, 0, 0]);
  });

  it('unknown, duplicate and non-string upgrades are dropped', () => {
    const upgrades = ['rael_hp', 'nope', 'rael_hp', 7, null, { toString: 1 }, '__proto__', 'ars_optics'];
    expect(decoded({ upgrades }).upgrades).toEqual(['rael_hp', 'ars_optics']);
  });

  it.each([[undefined], ['rael_hp'], [{ 0: 'rael_hp' }]])('upgrades %j becomes []', (upgrades) => {
    expect(decoded({ upgrades }).upgrades).toEqual([]);
  });

  it('bad stats become 0 and unknown stat keys are dropped', () => {
    const stats = { kills: -1, gamesPlayed: '4', victories: null, defeats: 2, cheats: 5 };
    expect(decoded({ stats }).stats).toEqual({ kills: 0, gamesPlayed: 0, victories: 0, defeats: 2, bestWave: 0 });
  });

  it('NaN and Infinity stats become 0', () => {
    // JSON.stringify turns NaN into null; 1e999 parses to Infinity, the only non-finite number a code can carry.
    const json = JSON.stringify({ ...full(), stats: { ...full().stats, defeats: NaN } }).replace('"kills":9', '"kills":1e999');
    expect(decodeProgress(rawCode(json), OPTS).progress.stats)
      .toEqual({ kills: 0, gamesPlayed: 4, victories: 3, defeats: 0, bestWave: 7 });
  });

  it.each([[undefined], [null], ['x'], [[1, 2]]])('stats %j gives every key at 0', (stats) => {
    expect(decoded({ stats }).stats).toEqual(Object.fromEntries(STAT_KEYS.map((k) => [k, 0])));
  });

  it.each([['nobody'], ['__proto__'], ['toString'], [{ toString: 1 }], [['scout']], [undefined]])(
    'hero %j becomes rael',
    (selectedHeroId) => {
      expect(decoded({ selectedHeroId }).selectedHeroId).toBe('rael');
    },
  );

  it('records are sanitized one by one', () => {
    const records = [{ livesLost: -1, timeMs: 'x' }, { livesLost: 2, extra: 1 }, ...new Array(8).fill(null)];
    expect(decoded({ records }).records).toEqual([null, { livesLost: 2, timeMs: null }, ...new Array(8).fill(null)]);
  });

  it.each([[undefined], ['x'], [[{ livesLost: 1 }]]])('records %j gives ten nulls', (records) => {
    expect(decoded({ records }).records).toEqual(new Array(10).fill(null));
  });

  it('only true beats with plain ids survive', () => {
    // Written as JSON text: in an object literal __proto__ would set the prototype, not a key.
    const beats = `{"ok_1":true,"__proto__":true,"${'a'.repeat(64)}":true,"${'b'.repeat(65)}":true,`
      + '"has space":true,"":true,"truthy":1,"off":false}';
    const json = JSON.stringify({ ...full(), seenStoryBeats: 0 }).replace('"seenStoryBeats":0', `"seenStoryBeats":${beats}`);
    const seen = decodeProgress(rawCode(json), OPTS).progress.seenStoryBeats;
    expect(Object.keys(seen)).toEqual(['ok_1', 'a'.repeat(64)]);
    expect(Object.getPrototypeOf(seen)).toBe(Object.prototype);
  });

  it.each([[undefined], [null], [[true]]])('seenStoryBeats %j becomes {}', (seenStoryBeats) => {
    expect(decoded({ seenStoryBeats }).seenStoryBeats).toEqual({});
  });

  it('settings and other extra keys carried by a code never come out', () => {
    const progress = decoded({ settings: { muted: true }, extra: 1 });
    expect(progress).toEqual(full());
    expect('settings' in progress).toBe(false);
  });
});
