# no-undef lint over src/ Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Extend the #87 `no-undef` lint from `scripts/` to `src/`, with per-runtime globals, enforced by the existing suite test.

**Architecture:** Three new flat-config objects in `eslint.config.js` (game code, Node tooling, tests). `npm run lint` gains `src`. `scripts/lint.test.js` derives its clean-run targets from `package.json` and pins each globals boundary.

**Tech Stack:** ESLint 10 flat config, `globals` 17, Vitest 2.

**Spec:** `docs/superpowers/specs/2026-12-13-no-undef-lint-src-design.md`

## Global Constraints

- Game code (`src/**/*.js` minus the Node-tooling and test globs) gets `globals.browser` ONLY: no Node, no vitest.
- Node tooling: `src/assets/**/*.js` and `src/systems/itchPackage.js` get `globals.node` ONLY: no browser.
- Tests and helpers: `src/**/*.test.js`, `src/**/*.testutil.js`, `src/scenes/gameSceneHarness.js` get `globals.browser` + `globals.node` + `globals.vitest`.
- Rule: `'no-undef': 'error'` and nothing else.
- `package.json` `lint` script becomes exactly `eslint scripts src`.
- The existing `scripts/` config object and its five tests stay behaviourally unchanged.
- No source file under `src/` changes (the trial run is clean under this config).

## Review Focus

- A Node-only global (`process`) in game code must be flagged: the core anti-goal.
- A browser global (`document`) in a Node-tooling module must be flagged, because flat config merges globals across objects.
- Test files under `src/assets/` must still get vitest and browser globals, even though `src/assets/**` is excluded from the game object.
- A narrowed `files` glob (top level only) must fail a test, not silently lint without the rule.
- The npm script and the suite test must lint the same targets.

---

### Task 1: Lint config, npm script, tests, docs

**Files:**
- Modify: `eslint.config.js` (append three objects after the existing `scripts/` object; extend the header comment by one or two lines on why `src/` is split by runtime)
- Modify: `package.json` (`"lint": "eslint scripts src"`)
- Modify: `scripts/lint.test.js`
- Modify: `CLAUDE.md` line 31 → `| Lint | \`npm run lint\` (\`no-undef\` over \`scripts/\` and \`src/\`) |`

**Interfaces:** none consumed; produces nothing other tasks use.

- [ ] **Step 1: Write the failing tests** in `scripts/lint.test.js`.

Change the existing clean-run test to read its targets from `package.json`, rename it, and keep its 20000 ms timeout unchanged (a cold lint of `src/` measured ~1 s on 2026-12-13):

```js
import { readFileSync } from 'node:fs';
const LINT_TARGETS = JSON.parse(readFileSync(resolve(ROOT, 'package.json'), 'utf8')).scripts.lint.split(/\s+/).slice(1);
// it('every lint target has no undefined references', …) → eslint.lintFiles(LINT_TARGETS), same problems/toEqual([]) body
// plus: expect(LINT_TARGETS).toEqual(['scripts', 'src']);
```

Add a helper `undefAt(path, code)` that runs `lintText(code, { filePath: resolve(ROOT, path) })` and returns **all** message texts (not only no-undef). A file that no config matches yields "File ignored…" and must fail the test. Then add a new `describe('no-undef over src/ (#96)')` with these tests (exact expected arrays):

| Test | Path | Code | Expected |
|---|---|---|---|
| game code allows browser globals | `src/systems/__lint_fixture.js` | `export const f = () => [document.title, window.innerWidth, localStorage, requestAnimationFrame, performance.now()];` | `[]` |
| game code flags Node and vitest globals | `src/systems/__lint_fixture.js` | `export const f = () => [process.env.X, describe, vi];` | `["'process' is not defined.", "'describe' is not defined.", "'vi' is not defined."]` |
| covers src/ at every depth | `src/__lint_fixture.js`, `src/ui/deep/__lint_fixture.js` | `export const f = () => undeclaredName;` | `["'undeclaredName' is not defined."]` each |
| Node tooling allows Node globals | `src/assets/__lint_fixture.js`, `src/systems/itchPackage.js` | `export const f = () => [process.env.X, process.cwd(), Buffer];` | `[]` each |
| Node tooling flags browser globals | `src/assets/__lint_fixture.js` | `export const f = () => [document, window];` | `["'document' is not defined.", "'window' is not defined."]` |
| tests and helpers get browser, Node and vitest | `src/systems/__lint_fixture.test.js`, `src/assets/__lint_fixture.test.js`, `src/ui/__lint_fixture.testutil.js`, `src/scenes/gameSceneHarness.js` | `describe('x', () => { beforeEach(() => vi.fn()); it('y', () => expect([document, process.env, afterEach]).toBeTruthy()); });` | `[]` each |

Use the path as the assertion message (`expect(msgs, path)`) in the loops.

- [ ] **Step 2: Run, expecting failures**

Run: `npx vitest run scripts/lint.test.js`
Expected: FAIL. `LINT_TARGETS` is `['scripts']`, the src paths report "File ignored because no matching configuration was supplied" (or similar), and the "flags" tests get no `no-undef` messages.

- [ ] **Step 3: Implement** in `eslint.config.js` and `package.json`.

```js
const SRC_NODE = ['src/assets/**/*.js', 'src/systems/itchPackage.js'];
const SRC_TESTS = ['src/**/*.test.js', 'src/**/*.testutil.js', 'src/scenes/gameSceneHarness.js'];
const MODULE = { ecmaVersion: 'latest', sourceType: 'module' };
// appended to the exported array:
{ files: ['src/**/*.js'], ignores: SRC_NODE, languageOptions: { ...MODULE, globals: globals.browser }, rules: { 'no-undef': 'error' } },
{ files: SRC_NODE, languageOptions: { ...MODULE, globals: globals.node }, rules: { 'no-undef': 'error' } },
{ files: SRC_TESTS, languageOptions: { ...MODULE, globals: { ...globals.browser, ...globals.node, ...globals.vitest } }, rules: { 'no-undef': 'error' } },
```

The `ignores` matters because flat config merges `globals` across matching objects; without it, Node tooling would also get browser globals. Test files under `src/assets/` skip the first object but the third gives them all three sets.

- [ ] **Step 4: Run, expecting a pass**

Run: `npx vitest run scripts/lint.test.js; echo "exit=$?"` → all tests pass, exit 0.
Run: `npm run lint; echo "exit=$?"` → no output, exit 0.

- [ ] **Step 5: Mutation checks.** Paste each failing output in the report, then revert each mutation:
  1. Spread `...globals.node` into the game-code object's globals → "game code flags Node and vitest globals" fails.
  2. Delete `ignores: SRC_NODE` → "Node tooling flags browser globals" fails.
  3. Drop `...globals.vitest` from the tests object → "tests and helpers…" fails.
  4. Change `files: ['src/**/*.js']` to `['src/*.js']` → "covers src/ at every depth" fails.
  5. Set the lint script back to `eslint scripts` → the clean-run test fails on `LINT_TARGETS`.

- [ ] **Step 6: Full suite**

Run: `npm test > /private/tmp/claude-501/-Users-keithtimko-projects-tower-defense/8a95f03b-58d2-452c-b9a7-6b7e063ddf52/scratchpad/suite96.log 2>&1; echo "exit=$?"`, then read the summary from that file (never pipe through tail or head). Expected: all pass. Report the test and file counts.

- [ ] **Step 7: Update `CLAUDE.md`** line 31 as above. **Do not commit**; the controller commits.
