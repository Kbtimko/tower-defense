// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { ESLint } from 'eslint';
import { fileURLToPath } from 'node:url';
import { dirname, resolve, relative } from 'node:path';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const eslint = new ESLint({ cwd: ROOT });

// lintText needs a path inside scripts/ so the scripts config applies; the file need not exist.
const undefMessages = async (code) => {
  const [result] = await eslint.lintText(code, { filePath: resolve(ROOT, 'scripts/__lint_fixture.mjs') });
  return result.messages.filter(m => m.ruleId === 'no-undef').map(m => m.message);
};

describe('no-undef over scripts/ (#87)', () => {
  // Counts every message, so a parse error (ruleId null) fails here too.
  it('scripts/ has no undefined references', async () => {
    const results = await eslint.lintFiles(['scripts']);
    const problems = results.flatMap(r => r.messages.map(m => `${relative(ROOT, r.filePath)}:${m.line} ${m.message}`));
    expect(problems).toEqual([]);
  }, 20000);

  it('catches a variable assigned in one function but declared only in another (#86)', async () => {
    const code = [
      'async function capture() { const info = { ok: true }; return info; }',
      'export async function recordClip() { info = await capture(); return info.ok; }',
    ].join('\n');
    expect(await undefMessages(code)).toEqual(["'info' is not defined.", "'info' is not defined."]);
  });

  // Pins the files glob: a narrowed glob would still lint these files, just without no-undef.
  it('covers .js files and subfolders, not only top-level .mjs', async () => {
    for (const path of ['scripts/__lint_fixture.js', 'scripts/art/__lint_fixture.mjs']) {
      const [result] = await eslint.lintText('export const f = () => undeclaredName;', { filePath: resolve(ROOT, path) });
      expect(result.messages.map(m => m.message), path).toEqual(["'undeclaredName' is not defined."]);
    }
  });

  it('allows the seven globals page.evaluate callbacks use', async () => {
    const code = 'export const f = () => [document.title, window.innerWidth, getComputedStyle, matchMedia, requestAnimationFrame, MutationObserver, location.href];';
    expect(await undefMessages(code)).toEqual([]);
  });

  // Pins the anti-goal: browser-only names outside the seven must stay undefined in Node code.
  // Not localStorage: globals.node already defines it, so it cannot prove the page list.
  it('still flags browser-only globals outside that list', async () => {
    expect(await undefMessages('export const f = () => [status, alert];')).toEqual(["'status' is not defined.", "'alert' is not defined."]);
  });
});
