# no-undef Lint over scripts/ Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `no-undef` checks every JS file under `scripts/`, via `npm run lint` and inside `npm test`.

**Architecture:** ESLint 10 flat config at the repo root, scoped to `scripts/`, with one rule. A vitest file drives the ESLint Node API so the suite enforces it.

**Tech Stack:** ESLint 10.16.0, globals 17.14.0, Vitest 2, Node 20.20.

**Spec:** docs/superpowers/specs/2026-12-11-no-undef-lint-design.md

## Global Constraints
- Exact versions: `eslint@10.16.0`, `globals@17.14.0` (devDependencies). Install them with `npm install -D eslint@10.16.0 globals@17.14.0`; do not take a newer version.
- One rule only: `'no-undef': 'error'`. Files: `scripts/**/*.{js,mjs,cjs}`.
- The page globals, exactly these seven, `readonly`: `document`, `window`, `getComputedStyle`, `matchMedia`, `requestAnimationFrame`, `MutationObserver`, `location`. Never spread `globals.browser`.
- Do not commit; the controller commits.

## Review Focus
- A future `page.evaluate` that uses a new page global (for example `localStorage`) must be flagged, not silently allowed (test 4).
- A syntax error in a script must fail the clean-lint test, not be skipped (test 1 counts every message, including `ruleId: null`).
- The #86 shape, a variable assigned in one function but declared only in another, must be caught (test 2).

---

### Task 1: ESLint `no-undef` over scripts/, enforced by the suite

**Files:**
- Modify: `package.json`, `package-lock.json` (via npm install; add a `"lint": "eslint scripts"` script after `"test:watch"`)
- Create: `eslint.config.js`
- Create: `scripts/lint.test.js`
- Modify: `CLAUDE.md` (commands table: add a row `| Lint scripts | \`npm run lint\` (\`no-undef\` over \`scripts/\`) |` after the `Watch tests` row)

- [ ] **Step 1: Install the dev dependencies**

Run: `npm install -D eslint@10.16.0 globals@17.14.0`
Expected: `package.json` devDependencies gain `"eslint": "^10.16.0"` and `"globals": "^17.14.0"`; `npx eslint --version` prints `v10.16.0`.

- [ ] **Step 2: Write the failing tests** in `scripts/lint.test.js`:

```js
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

  it('allows the seven globals page.evaluate callbacks use', async () => {
    const code = 'export const f = () => [document.title, window.innerWidth, getComputedStyle, matchMedia, requestAnimationFrame, MutationObserver, location.href];';
    expect(await undefMessages(code)).toEqual([]);
  });

  it('still flags a browser global outside that list', async () => {
    expect(await undefMessages('export const f = () => localStorage.getItem("k");')).toEqual(["'localStorage' is not defined."]);
  });
});
```

- [ ] **Step 3: Run and confirm they fail**

Run: `npx vitest run scripts/lint.test.js`
Expected: FAIL. With no config file, ESLint 10 throws "Could not find config file" (or every test fails). Paste the output in the report.

- [ ] **Step 4: Create `eslint.config.js`** with a `why` comment: only no-undef and only scripts/, because of #86's ReferenceError. The page globals are listed one by one because they appear only inside `page.evaluate()` callbacks, and spreading `globals.browser` would bless `name`, `status` and the like in Node code. Shape:

```js
import globals from 'globals';

const PAGE_EVALUATE_GLOBALS = ['document', 'window', 'getComputedStyle', 'matchMedia', 'requestAnimationFrame', 'MutationObserver', 'location'];

export default [
  {
    files: ['scripts/**/*.{js,mjs,cjs}'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: { ...globals.node, ...Object.fromEntries(PAGE_EVALUATE_GLOBALS.map(name => [name, 'readonly'])) },
    },
    rules: { 'no-undef': 'error' },
  },
];
```

Add the `lint` script to `package.json` and the CLAUDE.md row (see Files).

- [ ] **Step 5: Run the file, the lint and the full suite**

Run: `npx vitest run scripts/lint.test.js`. Expected: 4 passed.
Run: `npm run lint`. Expected: exit 0, no output.
Run: `npm run test`. Expected: all green. Report the test and file counts. The baseline is 4412 tests in 276 files, so this should be 4416 in 277.

- [ ] **Step 6: Mutation checks** (paste each failing output; restore after each):
1. Remove `'location'` from `PAGE_EVALUATE_GLOBALS`: tests 1 and 3 fail, and test 1 names the file and line using `location`.
2. Replace the seven-name spread with `...globals.browser`: test 4 fails.
3. Replace `scripts/release-media.mjs` with its pre-fix version (`git show 9f09c20^:scripts/release-media.mjs > scripts/release-media.mjs`): test 1 fails, listing `'info' is not defined` at lines 115 and 120. Restore with `git checkout -- scripts/release-media.mjs`.
