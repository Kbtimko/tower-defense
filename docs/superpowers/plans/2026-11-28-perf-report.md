# Perf Report Tidy-ups Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `npm run perf` flags uncommitted changes in its header and in `report.json`. It also writes `report.json` (exit 2) when build, preview or browser launch fails.

**Architecture:** Two pure helpers and one extra `perfExitCode` parameter go in `src/systems/perfVerdict.js`. `scripts/perf.mjs` moves setup inside one outer `try` and writes the report after it.

**Tech Stack:** Node ES modules, Vite, Playwright, Vitest.

**Spec:** `docs/superpowers/specs/2026-11-28-perf-report-design.md`

## Global Constraints

- `report.json` shape: `{ sha, dirty, code, gateError, budget, results }`. `dirty` is `string[]` (`[]` = clean). `gateError` is `null` or a single line.
- Dirtiness never changes the exit code. A `gateError` always makes it 2.
- The label shows at most 3 paths, then `…` (U+2026).
- Commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Stage explicit paths only. Never pipe test output through tail or head. Never `git stash`.

## Review Focus

1. A porcelain line starts with a space for unstaged changes (` M src/a.js`). Trimming a line before slicing off the status would cut the path's first letter.
2. `finally` must not throw when setup failed before `server` or `browser` existed.
3. The per-run `try/catch` and the `break runLoop` exits must behave exactly as before.

---

### Task 1: dirty-tree label and an always-written report (#85)

**Files:**
- Modify: `src/systems/perfVerdict.js`
- Test: `src/systems/perfVerdict.test.js`
- Modify: `scripts/perf.mjs`

**Interfaces:**
- `dirtyPaths(porcelain: string) → string[]`
- `treeLabel(sha: string, dirty: string[]) → string`
- `perfExitCode(results, maxLoad, gateError = null) → 0 | 1 | 2`

- [ ] **Step 1: Write the failing tests.** Append to `src/systems/perfVerdict.test.js`. Vitest globals are on, as in the rest of the file.

```js
import { dirtyPaths, treeLabel } from './perfVerdict.js';
describe('dirtyPaths: what `git status --porcelain` says is uncommitted', () => {
  it('is empty for a clean tree', () => {
    expect(dirtyPaths('')).toEqual([]);
    expect(dirtyPaths('\n   \n')).toEqual([]);
  });
  it('lists modified, deleted, staged and untracked paths, whole', () =>
    expect(dirtyPaths(' M src/a.js\n D .claude/x\nA  index.html\n?? new.js\n')).toEqual(['src/a.js', '.claude/x', 'index.html', 'new.js']));
  it('keeps the new path of a rename', () => expect(dirtyPaths('R  old.js -> src/b.js\n')).toEqual(['src/b.js']));
});
describe('treeLabel', () => {
  it('is the bare sha on a clean tree', () => expect(treeLabel('abc1234', [])).toBe('abc1234'));
  it('counts the paths and names up to three', () => {
    expect(treeLabel('abc1234', ['src/a.js'])).toBe('abc1234 + 1 uncommitted (src/a.js)');
    expect(treeLabel('abc1234', ['a', 'b', 'c'])).toBe('abc1234 + 3 uncommitted (a, b, c)');
    expect(treeLabel('abc1234', ['a', 'b', 'c', 'd'])).toBe('abc1234 + 4 uncommitted (a, b, c, …)');
  });
});
describe('perfExitCode with a gate error', () => {
  it('is 2 whatever the results say', () => {
    expect(perfExitCode([], 6, 'listen EADDRINUSE: address already in use :::4190')).toBe(2);
    expect(perfExitCode([ok, ok], 6, 'browser closed')).toBe(2);
  });
  it('a null gate error leaves the result alone', () => {
    expect(perfExitCode([ok, ok], 6, null)).toBe(0);
    expect(perfExitCode([ok, { ...ok, failures: ['fps 20'] }], 6, null)).toBe(1);
  });
});
```

- [ ] **Step 2: Run to verify they fail.** Run `npx vitest run src/systems/perfVerdict.test.js`. Expected:
  - the `dirtyPaths` and `treeLabel` tests FAIL ("not a function");
  - the `perfExitCode([ok, ok], 6, 'browser closed')` assertion FAILS (it gets 0).

- [ ] **Step 3: Implement** in `src/systems/perfVerdict.js`:
  - In `perfExitCode`, add the parameter `gateError = null`. Make its first line `if (gateError) return 2;`.
  - Extend the comment above it: "A gate error (build, preview or browser launch failed) is 2 too."
  - Append:

```js
// `git status --porcelain` lines are "XY path" (or "XY old -> new" for a rename). X or Y
// can be a space, so the status is sliced off by position, never trimmed. Untracked files
// count: the gate builds the working tree, so a new imported file is part of what it measured.
export function dirtyPaths(porcelain) {
  return porcelain.split('\n').filter(line => line.trim())
    .map(line => line.slice(3))
    .map(p => (p.includes(' -> ') ? p.split(' -> ').pop() : p));
}

// The commit the numbers belong to, plus what wasn't committed when they were taken.
export function treeLabel(sha, dirty) {
  if (!dirty.length) return sha;
  const named = dirty.slice(0, 3).join(', ') + (dirty.length > 3 ? ', …' : '');
  return `${sha} + ${dirty.length} uncommitted (${named})`;
}
```

- [ ] **Step 4: Run again.** `npx vitest run src/systems/perfVerdict.test.js`. Expected: all PASS.

- [ ] **Step 5: Restructure `scripts/perf.mjs`.**
  - Import `dirtyPaths` and `treeLabel` alongside `perfVerdict`, `perfExitCode` and `unmeasurableReason`.
  - In the header comment, change "a run that errored)" to "a run that errored, or the gate itself failed: build, preview or browser launch)". Change "HEAD's short sha goes in the header and report." to "HEAD's short sha, plus any uncommitted paths (the build is the working tree), goes in the header and report."
  - Replace everything from `const sha = execFileSync(...)` to the end of the file with the block below. The `runLoop: for ...` body, from `runLoop:` through the closing `}` of the outer `for`, is copied **unchanged** from the current file where the comment says so:

```js
const sha = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).trim();
// The gate builds the working tree, so uncommitted edits are part of what it measures.
const dirty = dirtyPaths(execFileSync('git', ['status', '--porcelain'], { encoding: 'utf8' }));
const label = treeLabel(sha, dirty);
console.log(`perf gate @ ${label}${args.includes('--no-build') ? ' (--no-build: reusing the existing capture build)' : ''}`);

const results = [];
let server, browser, gateError = null;
try {
  if (!args.includes('--no-build')) {
    await build({ mode: 'capture', logLevel: 'warn', build: { outDir: DIST, emptyOutDir: true } });
  }
  server = await preview({ logLevel: 'warn', build: { outDir: DIST }, preview: { port: PORT, strictPort: true } });
  browser = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
  // runLoop: for (...) ... — COPY THE EXISTING runLoop BLOCK HERE UNCHANGED
} catch (e) {
  // Setup (build, preview, launch), or anything the per-run catch doesn't hold: the report
  // is still written, so a failed gate never leaves a stale one looking current.
  gateError = String(e?.message ?? e).split('\n')[0];
  console.error(`perf gate errored: ${gateError}`);
} finally {
  await browser?.close().catch(() => {});
  server?.httpServer.close();
}
const code = perfExitCode(results, B.maxLoad, gateError);
mkdirSync(OUT, { recursive: true });
writeFileSync(`${OUT}/report.json`, JSON.stringify({ sha, dirty, code, gateError, budget: B, results }, null, 2));
console.log(['perf gate passed', 'perf gate FAILED (a verdict failed)', 'perf gate UNMEASURABLE (host load, software GL, a run errored, or the gate failed to start)'][code] + `  @ ${label}`);
process.exit(code);
```

  - Delete the old `const results = [];`, the old `server` / `browser` consts and the old `try { ... } finally { ... }` wrapper. The new block replaces them.
  - Run `node --check scripts/perf.mjs`. Expected: no output, exit 0.

- [ ] **Step 6: Mutation check.**
  - Delete `if (gateError) return 2;`. The "is 2 whatever the results say" test fails. Restore.
  - Change `.pop()` to `[0]`. The rename test fails. Restore.
  - Change `line.slice(3)` to `line.trim().slice(3)`. The "lists modified…" test fails. Restore.

  Paste all three raw outputs.

- [ ] **Step 7: Full suite.** Run `npm run test` and record the file count, test count and exit code.

- [ ] **Step 8: Commit**

```bash
git add src/systems/perfVerdict.js src/systems/perfVerdict.test.js scripts/perf.mjs
git commit -m "chore(perf): flag uncommitted paths and always write the report (#85)"
```
