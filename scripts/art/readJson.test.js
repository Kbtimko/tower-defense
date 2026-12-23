// @vitest-environment node
import { describe, it, expect, afterAll } from 'vitest';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readJson } from './readJson.mjs';

describe('readJson', () => {
  const tmp = mkdtempSync(join(tmpdir(), 'readjson-'));
  afterAll(() => rmSync(tmp, { recursive: true, force: true }));
  it('returns the parsed value', () => {
    writeFileSync(join(tmp, 'ok.json'), '{"a":[1,2]}');
    expect(readJson(join(tmp, 'ok.json'))).toEqual({ a: [1, 2] });
  });
  it('names the file when it is not valid JSON', () => {
    const p = join(tmp, 'bad.json');
    writeFileSync(p, '{ "assets": [ }');
    expect(() => readJson(p)).toThrow(`${p} is not valid JSON: `);
  });
  it('names the file when it cannot be read', () => {
    const p = join(tmp, 'missing.json');
    expect(() => readJson(p)).toThrow(`cannot read ${p}: `);
  });
});
