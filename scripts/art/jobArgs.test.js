// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { jobArgProblems } from './jobArgs.mjs';

describe('jobArgProblems', () => {
  it('accepts good args and absent flags', () => {
    expect(jobArgProblems(['--job', 'smoke', '--candidates', '4', '--cache', '/tmp/c', '--fake'])).toEqual([]);
    expect(jobArgProblems(['--job', 'smoke'])).toEqual([]);
  });
  it('rejects a value flag followed by another flag, or by nothing', () => {
    expect(jobArgProblems(['--job', '--dry-run'])).toEqual(['--job needs a value']);
    expect(jobArgProblems(['--job', 'smoke', '--candidates'])).toEqual(['--candidates needs a value']);
    expect(jobArgProblems(['--job'])).toEqual(['--job needs a value']);
  });
  it('lists every missing value, in flag order', () => {
    expect(jobArgProblems(['--cache', '--job', 'smoke', '--port', '--reroll', '--fake']))
      .toEqual(['--reroll needs a value', '--cache needs a value', '--port needs a value']);
  });
});
