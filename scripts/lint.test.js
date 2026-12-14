// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { ESLint } from 'eslint';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve, relative } from 'node:path';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const eslint = new ESLint({ cwd: ROOT });

// Derived from the npm script so the test and `npm run lint` cannot drift apart.
const LINT_TARGETS = JSON.parse(readFileSync(resolve(ROOT, 'package.json'), 'utf8')).scripts.lint.split(/\s+/).slice(1);

// Returns every message (not only no-undef) so an unmatched path, which ESLint reports as
// "File ignored...", fails the assertion instead of passing as an empty list.
const undefAt = async (path, code) => {
  const [result] = await eslint.lintText(code, { filePath: resolve(ROOT, path) });
  return result.messages.map(m => m.message);
};

// lintText needs a path inside scripts/ so the scripts config applies; the file need not exist.
const undefMessages = async (code) => {
  const [result] = await eslint.lintText(code, { filePath: resolve(ROOT, 'scripts/__lint_fixture.mjs') });
  return result.messages.filter(m => m.ruleId === 'no-undef').map(m => m.message);
};

describe('no-undef lint (#87, #96)', () => {
  // Counts every message, so a parse error (ruleId null) fails here too.
  it('every lint target has no undefined references', async () => {
    expect(LINT_TARGETS).toEqual(['scripts', 'src']);
    const results = await eslint.lintFiles(LINT_TARGETS);
    const problems = results.flatMap(r => r.messages.map(m => `${relative(ROOT, r.filePath)}:${m.line} ${m.message}`));
    expect(problems).toEqual([]);
  }, 20000);
});

describe('no-undef over scripts/ (#87)', () => {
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

describe('no-undef over src/ (#96)', () => {
  const FIXTURE = 'src/systems/__lint_fixture.js';

  it('game code allows browser globals', async () => {
    const code = 'export const f = () => [document.title, window.innerWidth, localStorage, requestAnimationFrame, performance.now()];';
    expect(await undefAt(FIXTURE, code)).toEqual([]);
  });

  it('game code flags Node and vitest globals', async () => {
    const code = 'export const f = () => [process.env.X, describe, vi];';
    expect(await undefAt(FIXTURE, code)).toEqual(["'process' is not defined.", "'describe' is not defined.", "'vi' is not defined."]);
  });

  it('covers src/ at every depth', async () => {
    for (const path of ['src/__lint_fixture.js', 'src/ui/deep/__lint_fixture.js']) {
      expect(await undefAt(path, 'export const f = () => undeclaredName;'), path).toEqual(["'undeclaredName' is not defined."]);
    }
  });

  it('Node tooling allows Node globals', async () => {
    for (const path of ['src/assets/__lint_fixture.js', 'src/systems/itchPackage.js']) {
      expect(await undefAt(path, 'export const f = () => [process.env.X, process.cwd(), Buffer];'), path).toEqual([]);
    }
  });

  it('Node tooling flags browser globals', async () => {
    expect(await undefAt('src/assets/__lint_fixture.js', 'export const f = () => [document, window];')).toEqual(["'document' is not defined.", "'window' is not defined."]);
  });

  it('tests and helpers get browser, Node and vitest', async () => {
    const code = "describe('x', () => { beforeEach(() => vi.fn()); it('y', () => expect([document, process.env, afterEach]).toBeTruthy()); });";
    for (const path of ['src/systems/__lint_fixture.test.js', 'src/assets/__lint_fixture.test.js', 'src/ui/__lint_fixture.testutil.js', 'src/scenes/gameSceneHarness.js']) {
      expect(await undefAt(path, code), path).toEqual([]);
    }
  });
});
