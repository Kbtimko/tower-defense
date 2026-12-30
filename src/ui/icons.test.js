// @vitest-environment node
// Every emoji the game shows must have an icon in our font, or one stray system emoji
// (different on every phone) turns up beside the drawn set.
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { brotliDecompressSync } from 'node:zlib';
import { FONTS, ICON_FAMILY } from '../data/theme.js';

const ROOT = new URL('../../', import.meta.url);

// Plain signs the interface draws as text, tinted by their button.
const TEXT_SIGNS = new Set([...'→−▶▸★☆✓✕⛶⏻']);
const VARIATION_SELECTOR = 0xfe0f;

// The code points a WOFF2 font maps: header, table directory, then one Brotli stream.
function codePoints(buf) {
  let at = 48;
  const base128 = () => { let v = 0; for (;;) { const b = buf[at++]; v = v * 128 + (b & 127); if (!(b & 128)) return v; } };
  let offset = 0;
  let cmap = null;
  for (let i = 0; i < buf.readUInt16BE(12); i++) {
    const flags = buf[at++];
    const index = flags & 63;
    let transformed = (flags >> 6) !== 0;
    if (index === 63) at += 4;
    if (index === 10 || index === 11) transformed = (flags >> 6) === 0; // glyf, loca: 0 means transformed
    const length = base128();
    const stored = transformed ? base128() : length;
    if (index === 0) cmap = offset;
    offset += stored;
  }
  const data = brotliDecompressSync(buf.subarray(at, at + buf.readUInt32BE(20))).subarray(cmap);
  const out = new Set();
  for (let i = 0; i < data.readUInt16BE(2); i++) {
    const t = data.readUInt32BE(4 + i * 8 + 4);
    if (data.readUInt16BE(t) !== 12) continue;
    for (let g = 0; g < data.readUInt32BE(t + 12); g++) {
      const [from, to] = [data.readUInt32BE(t + 16 + g * 12), data.readUInt32BE(t + 20 + g * 12)];
      for (let c = from; c <= to; c++) out.add(c);
    }
  }
  return out;
}

function shownSymbols() {
  const files = readdirSync(new URL('src/', ROOT), { recursive: true })
    .filter((f) => f.endsWith('.js') && !f.endsWith('.test.js')).map((f) => `src/${f}`);
  const found = new Map();
  for (const f of ['index.html', ...files]) {
    for (const line of readFileSync(new URL(f, ROOT), 'utf8').split('\n')) {
      if (/^\s*(\/\/|\*|\/\*)/.test(line)) continue;
      for (const ch of line.split(' // ')[0]) {
        const c = ch.codePointAt(0);
        const drawing = c >= 0x2500 && c < 0x25a0; // box-drawing rules in section comments
        if (c >= 0x2190 && !drawing && c !== VARIATION_SELECTOR && !TEXT_SIGNS.has(ch)) found.set(ch, f);
      }
    }
  }
  return found;
}

describe('icon font', () => {
  const mapped = codePoints(readFileSync(new URL('src/ui/icons.woff2', ROOT)));

  it('has an icon for every emoji in the game', () => {
    const shown = shownSymbols();
    expect(shown.size).toBeGreaterThan(30); // the scan really reads the source
    const missing = [...shown].filter(([ch]) => !mapped.has(ch.codePointAt(0))).map(([ch, f]) => `${ch} in ${f}`);
    expect(missing).toEqual([]);
  });

  it('swallows the "draw as emoji" selector instead of leaving a gap', () => {
    expect(mapped.has(VARIATION_SELECTOR)).toBe(true);
  });

  it('leaves digits, letters and text signs to the text faces', () => {
    for (const ch of ['A', '0', ' ', ...TEXT_SIGNS]) expect(mapped.has(ch.codePointAt(0)), ch).toBe(false);
  });

  it('comes right after the text face in both stacks, ahead of any system emoji', () => {
    for (const stack of [FONTS.heading, FONTS.body]) expect(stack.split(', ')[1]).toBe(`"${ICON_FAMILY}"`);
  });
});
