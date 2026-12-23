# Art Pipeline Minors Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:**
- A corrupt job, reroll or facing file gives a one-line error that names the file.
- A value flag with no value is rejected.
- The art pipeline's Python unittests run inside `npm test`.

**Architecture:**
- A `readJson` helper, used by the three CLIs' existing error paths.
- A pure `jobArgProblems` check.
- A vitest wrapper that spawns `python3 -m unittest discover`.

**Tech Stack:** Node ES modules, Vitest, Python 3 unittest.

**Spec:** `docs/superpowers/specs/2026-11-29-art-pipeline-minors-design.md`

## Global Constraints

- Error text, exactly:
  - read failure: `cannot read ${path}: ${err.message}`;
  - parse failure: `${path} is not valid JSON: ${err.message}`;
  - flag with no value: `--${name} needs a value`.
- The flags that need a value, in this order: `job`, `candidates`, `reroll`, `cache`, `port`.
- The Python spawn uses `python3` with `PYTHONDONTWRITEBYTECODE=1`. If python3 is missing the test fails; it is never skipped.
- Commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Stage explicit paths only. Never pipe test output through tail or head. Never `git stash`.

## Review Focus

1. A corrupt file must fail **before** `runJob` creates anything in the cache.
2. `runJob`'s and `prepareApply`'s existing error behaviour must be unchanged for valid files: same return codes, same messages.
3. The Python wrapper must not pass when discovery finds nothing (Python 3.9 exits 0 on "Ran 0 tests").
4. No `__pycache__/` may be left behind by `npm test`.

---

### Task 1: file-naming JSON errors and value-flag checks (#71a)

**Files:**
- Create: `scripts/art/readJson.mjs`, `scripts/art/readJson.test.js`
- Create: `scripts/art/jobArgs.mjs`, `scripts/art/jobArgs.test.js`
- Modify: `scripts/art/runJob.mjs`: `loadFacing` (~27-30) and `runJob` (~101-119)
- Modify: `scripts/art/apply.mjs`: `prepareApply` (~119-121)
- Modify: `scripts/art/review.mjs`: `buildReview` (~62)
- Modify: `scripts/generate-art.mjs`: the `if (flag('job'))` branch (~37)
- Test: `scripts/art/runJob.test.js`, `scripts/art/applyExec.test.js`, `scripts/art/review.test.js`

**Interfaces:** `readJson(path) → any` (throws an `Error` with the constraint text). `jobArgProblems(argv: string[]) → string[]`.

- [ ] **Step 1: Write the failing tests.**

`scripts/art/readJson.test.js`:

```js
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
```

`scripts/art/jobArgs.test.js`:

```js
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
  });
  it('lists every missing value, in flag order', () => {
    expect(jobArgProblems(['--cache', '--job', 'smoke', '--port', '--reroll', '--fake']))
      .toEqual(['--reroll needs a value', '--cache needs a value', '--port needs a value']);
  });
});
```

In `scripts/art/runJob.test.js`, inside `describe('runJob --fake / --dry-run / resume / reroll')`, after "refuses a job whose batch differs from its file name", add:

```js
  it('names a corrupt job file and writes nothing', async () => {
    const root = makeRepo({});
    const jobPath = join(root, 'scripts/art/jobs/t.json');
    writeFileSync(jobPath, '{ "batch": "t", "assets": [ }');
    const logs = [];
    expect(await run(root, { fake: true, log: m => logs.push(m) })).toBe(1);
    expect(logs.join('\n')).toContain(`${jobPath} is not valid JSON: `);
    expect(existsSync(join(root, 'cache'))).toBe(false);
    rmSync(root, { recursive: true, force: true });
  });

  it('names a corrupt facing.json and writes nothing', async () => {
    const root = makeRepo({});
    const facingPath = join(root, 'scripts/art/facing.json');
    writeFileSync(facingPath, '{"tower_cannon": ');
    const logs = [];
    expect(await run(root, { fake: true, log: m => logs.push(m) })).toBe(1);
    expect(logs.join('\n')).toContain(`${facingPath} is not valid JSON: `);
    expect(existsSync(join(root, 'cache'))).toBe(false);
    rmSync(root, { recursive: true, force: true });
  });

  it('names a corrupt reroll file and adds no candidates', async () => {
    const root = makeRepo({});
    await run(root, { fake: true });
    const picks = join(root, 'picks.json');
    writeFileSync(picks, '{"reroll": [');
    const logs = [];
    expect(await run(root, { fake: true, reroll: picks, log: m => logs.push(m) })).toBe(1);
    expect(logs.join('\n')).toContain(`${picks} is not valid JSON: `);
    expect(ls(root, 'tower_cannon')).toEqual(['0.json', '0.png', '1.json', '1.png', '2.json', '2.png']);
    rmSync(root, { recursive: true, force: true });
  });
```

  Check first how `makeRepo` in `runJob.test.js` writes `scripts/art/facing.json`. If it doesn't write one, the facing test must write the corrupt file itself; the snippet above already does. `loadFacing` reads it if it exists.

In `scripts/art/applyExec.test.js`, after "reports a batch with no job file", add:

```js
  it('names a corrupt job file', () => {
    makeRepo(JOB);
    const jobPath = join(tmp, 'scripts/art/jobs/b.json');
    writeFileSync(jobPath, '{ "batch": "b", "assets": [ }');
    const r = prepareApply({ repoRoot: tmp, picks: { batch: 'b', picks: {} }, cache, timestamp: 'TS' });
    expect(r.errors).toHaveLength(1);
    expect(r.errors[0]).toContain(`${jobPath} is not valid JSON: `);
    expect(r.steps).toEqual([]);
  });

  it('names a corrupt facing.json', () => {
    makeRepo(JOB);
    const facingPath = join(tmp, 'scripts/art/facing.json');
    writeFileSync(facingPath, '{"tower_cannon": ');
    const r = prepareApply({ repoRoot: tmp, picks: { batch: 'b', picks: {} }, cache, timestamp: 'TS' });
    expect(r.errors).toHaveLength(1);
    expect(r.errors[0]).toContain(`${facingPath} is not valid JSON: `);
  });
```

In `scripts/art/review.test.js`, after "refuses a job whose batch differs from its file name", add:

```js
  it('names a corrupt job file', async () => {
    const tmp = makeRepo({ default: true });
    try {
      const jobPath = join(tmp, 'scripts/art/jobs/r.json');
      writeFileSync(jobPath, '{ "batch": "r", "assets": [ }');
      await expect(buildReview({ repoRoot: tmp, batch: 'r', cache: join(tmp, 'cache') }))
        .rejects.toThrow(`${jobPath} is not valid JSON: `);
    } finally { rmSync(tmp, { recursive: true, force: true }); }
  });
```

- [ ] **Step 2: Run to verify they fail.** Run `npx vitest run scripts/art/readJson.test.js scripts/art/jobArgs.test.js scripts/art/runJob.test.js scripts/art/applyExec.test.js scripts/art/review.test.js`. Expected:
  - the two new files fail on import;
  - the new runJob, applyExec and review tests FAIL;
  - every existing test passes.

  The new runJob and applyExec tests fail because a raw `SyntaxError` is thrown. The new review test fails because its message lacks the path.

- [ ] **Step 3: Implement.**

`scripts/art/readJson.mjs`:

```js
import { readFileSync } from 'node:fs';

// Every JSON input to the art CLIs is hand-edited (jobs, picks, reroll lists, facing.json), so a
// typo must name the file instead of surfacing as a bare SyntaxError from <anonymous_script>.
export function readJson(path) {
  let text;
  try { text = readFileSync(path, 'utf8'); } catch (err) { throw new Error(`cannot read ${path}: ${err.message}`); }
  try { return JSON.parse(text); } catch (err) { throw new Error(`${path} is not valid JSON: ${err.message}`); }
}
```

`scripts/art/jobArgs.mjs`:

```js
// The --job path's flags that take a value. A missing value used to swallow the next flag:
// `--job --dry-run` looked for a job named "--dry-run".
export const JOB_VALUE_FLAGS = ['job', 'candidates', 'reroll', 'cache', 'port'];

export function jobArgProblems(argv) {
  return JOB_VALUE_FLAGS.filter((name) => {
    const i = argv.indexOf(`--${name}`);
    if (i === -1) return false;
    const v = argv[i + 1];
    return v === undefined || v.startsWith('--');
  }).map(name => `--${name} needs a value`);
}
```

`scripts/art/runJob.mjs`:
- Import `readJson` from `./readJson.mjs`.
- `loadFacing` body: `const p = join(repoRoot, 'scripts/art/facing.json'); return existsSync(p) ? readJson(p) : {};`
- In `runJob`, replace `const raw = JSON.parse(readFileSync(jobPath, 'utf8'));` and the `resolveJob(...)` line so that the job and facing are read first:

```js
  let raw, facing;
  try { raw = readJson(jobPath); facing = loadFacing(repoRoot); } catch (err) { log(err.message); return 1; }
  if (candidates !== undefined && candidates !== null) raw.candidates = candidates;

  const { job, errors } = resolveJob(raw, loadPromptSources(repoRoot), { facing, batchName: batch });
```

- Replace the reroll line with:

```js
  if (reroll) {
    try { rerollSet = new Set(readJson(reroll).reroll ?? []); } catch (err) { log(err.message); return 1; }
  }
```

- Leave `readFileSync` imported if other code in the file still uses it.

`scripts/art/apply.mjs`, in `prepareApply`: import `readJson` from `./readJson.mjs`, then replace the `const facing = loadFacing(repoRoot);` line and the `resolveJob(JSON.parse(...)` call with:

```js
  let rawJob, facing;
  try { rawJob = readJson(jobPath); facing = loadFacing(repoRoot); } catch (err) { return fail([err.message]); }
  const { job, errors: jobErrors } = resolveJob(rawJob,
    loadPromptSources(repoRoot), { facing, batchName: picks.batch });
```

`scripts/art/review.mjs`: import `readJson` from `./readJson.mjs`. In `buildReview`, change `resolveJob(JSON.parse(readFileSync(jobPath, 'utf8')),` to `resolveJob(readJson(jobPath),`. Remove `readFileSync` from the `node:fs` import only if nothing else in the file uses it.

`scripts/generate-art.mjs`, at the top of the `if (flag('job')) {` block, before `runJob` is imported:

```js
  const { jobArgProblems } = await import('./art/jobArgs.mjs');
  const problems = jobArgProblems(argv);
  if (problems.length) {
    for (const p of problems) console.error(p);
    console.error('usage: npm run art -- --job <batch> [--candidates N] [--reroll picks.json] [--cache dir] [--port N] [--fake] [--dry-run] [--no-prepare]');
    process.exit(1);
  }
```

- [ ] **Step 4: Run again.** Run the Step 2 command. Expected: all PASS. Then run `node --check` on each of the five modified `.mjs` files. Expected: exit 0.

- [ ] **Step 5: Mutation check.**
  - In `runJob`, move `facing = loadFacing(repoRoot)` out of the `try`. The facing test fails. Restore.
  - In `jobArgs.mjs`, drop the `|| v.startsWith('--')` part. The "followed by another flag" test fails. Restore.
  - In `readJson`, rethrow the raw parse error (`catch (err) { throw err; }`). The readJson, runJob, applyExec and review "corrupt job" tests fail. Restore.

  Paste each raw output.

- [ ] **Step 6: Commit**

```bash
git add scripts/art/readJson.mjs scripts/art/readJson.test.js scripts/art/jobArgs.mjs scripts/art/jobArgs.test.js scripts/art/runJob.mjs scripts/art/apply.mjs scripts/art/review.mjs scripts/generate-art.mjs scripts/art/runJob.test.js scripts/art/applyExec.test.js scripts/art/review.test.js
git commit -m "fix(art): name the file on corrupt JSON and reject value flags with no value (#71a)"
```

### Task 2: the Python unittests run in `npm test` (#71h)

**Files:**
- Create: `scripts/art/pythonSuite.test.js`

- [ ] **Step 1: Write the wrapper.**

```js
// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// The art pipeline's Python half (normalize.py, prepare_review.py, build sheets) has its own
// unittest files; running them here puts them in `npm test`. No skip when python3 is missing:
// a skipped suite reads as a pass. PYTHONDONTWRITEBYTECODE keeps __pycache__ out of scripts/.
const DIR = fileURLToPath(new URL('.', import.meta.url));
const MODULES = readdirSync(DIR).filter(f => /^test_.*\.py$/.test(f)).map(f => f.slice(0, -3));

describe('art pipeline Python unittests', () => {
  it('pass, and every test_*.py file runs tests', () => {
    const r = spawnSync('python3', ['-m', 'unittest', 'discover', '-v', '-s', DIR, '-p', 'test_*.py'], {
      cwd: DIR, encoding: 'utf8', env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' },
    });
    expect(r.error, 'could not start python3').toBeUndefined();
    const out = `${r.stdout}\n${r.stderr}`;
    expect(r.status, out.slice(-4000)).toBe(0);
    // Python < 3.12 exits 0 when discovery finds nothing, so the count is checked too.
    expect(Number(/^Ran (\d+) tests? /m.exec(r.stderr)?.[1] ?? 0)).toBeGreaterThan(0);
    expect(MODULES.length).toBeGreaterThan(0);
    for (const m of MODULES) expect(out, `${m}.py ran no tests`).toContain(`(${m}.`);
  }, 120_000);
});
```

- [ ] **Step 2: Run it.** Run `npx vitest run scripts/art/pythonSuite.test.js`. Expected: PASS. Then `ls scripts/__pycache__ scripts/art/__pycache__`. Expected: "No such file or directory" for both.

- [ ] **Step 3: Mutation check (prove it fails).**
  - In `scripts/art/test_normalize.py`, change the expected value of the first `assertEqual` you find. The wrapper fails, and its message shows the Python failure. Restore.
  - In the wrapper, change the pattern `'test_*.py'` to `'test_n*.py'`. The per-module check fails for `test_prepare_review` (or `test_build_sheets`). Restore.

  Paste both raw outputs. Run `git diff --stat` and confirm only the new file is changed.

- [ ] **Step 4: Full suite.** Run `npm run test`. Record the file count, test count and exit code. Confirm again that no `__pycache__` was left behind.

- [ ] **Step 5: Commit**

```bash
git add scripts/art/pythonSuite.test.js
git commit -m "test(art): run the pipeline's Python unittests inside npm test (#71h)"
```
