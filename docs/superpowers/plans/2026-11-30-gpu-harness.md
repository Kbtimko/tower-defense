# Capture Harness on the GPU Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `scripts/capture.mjs` (screens, matrix, map shots) launches Chromium on the Metal GPU on macOS, prints the WebGL renderer it got, and keeps `--software-gl` as an opt-out.

**Architecture:** Pure launch and warning helpers plus a renderer probe in `scripts/captureCore.mjs`, unit-tested with fakes. Then `capture.mjs` is wired to them, and `perf.mjs` / `release-media.mjs` share the one `GPU_ARGS`.

**Tech Stack:** Node ES modules, Playwright, Vitest 2 (`// @vitest-environment node` in `scripts/captureCore.test.js`).

**Spec:** `docs/superpowers/specs/2026-11-30-gpu-harness-design.md`

## Global Constraints

- `GPU_ARGS` is exactly `['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist']`.
- `launchOptions({ platform, softwareGl })` returns `{ args: [...GPU_ARGS] }` only for `platform === 'darwin' && !softwareGl`, and otherwise `{}`.
- The warning text is exactly `` `GPU requested but WebGL is on ${what}: timing-sensitive steps will run slow (#79)` ``. `what` is the renderer string, or `no WebGL renderer` when the renderer is `''`, `'n/a'`, `null` or `undefined`.
- The warning never changes an exit code.
- Never run `node scripts/capture.mjs`, `perf.mjs` or `release-media.mjs` in tasks. The controller runs them live.
- Commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

- **A GPU launch that silently falls back to SwiftShader** must show in the output: the `GL:` line, plus the warning (Task 1 tests, Task 2 wiring).
- **`--software-gl` on its own** must not print the warning: GPU was not requested (Task 1 test).
- **`launchOptions` must not hand out the shared array** for a caller to mutate (Task 1 test).

---

### Task 1: launch helpers and renderer probe in `captureCore.mjs`

**Files:**
- Modify: `scripts/captureCore.mjs`
- Test: `scripts/captureCore.test.js`

**Interfaces:**
- Produces:
  - `GPU_ARGS: string[]`
  - `launchOptions({ platform: string, softwareGl?: boolean }) → { args?: string[] }`
  - `gpuFallbackWarning(renderer: string | null | undefined, gpuRequested: boolean) → string | null`
  - `rendererOf(browser) → Promise<string>`

- [ ] **Step 1: Write the failing tests** (add the four names to the existing import from `./captureCore.mjs`)

```js
describe('launchOptions', () => {
  it('launches on the Metal GPU on macOS by default', () => {
    expect(launchOptions({ platform: 'darwin' })).toEqual({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
  });
  it('hands out a copy, not the shared GPU_ARGS', () => {
    const o = launchOptions({ platform: 'darwin' });
    expect(o.args).not.toBe(GPU_ARGS);
    o.args.push('--x');
    expect(GPU_ARGS).toHaveLength(3);
  });
  it('keeps Chromium defaults with --software-gl or off macOS', () => {
    expect(launchOptions({ platform: 'darwin', softwareGl: true })).toEqual({});
    expect(launchOptions({ platform: 'linux' })).toEqual({});
    expect(launchOptions({ platform: 'win32' })).toEqual({});
  });
});

describe('gpuFallbackWarning', () => {
  const metal = 'ANGLE (Apple, ANGLE Metal Renderer: Apple M4, Unspecified Version)';
  const swift = 'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)';
  it('is silent on a hardware renderer', () => {
    expect(gpuFallbackWarning(metal, true)).toBeNull();
  });
  it('names a SwiftShader renderer when the GPU was requested', () => {
    expect(gpuFallbackWarning(swift, true)).toBe(`GPU requested but WebGL is on ${swift}: timing-sensitive steps will run slow (#79)`);
  });
  it.each(['', 'n/a', null, undefined])('says "no WebGL renderer" for %j', (r) => {
    expect(gpuFallbackWarning(r, true)).toBe('GPU requested but WebGL is on no WebGL renderer: timing-sensitive steps will run slow (#79)');
  });
  it('is silent when the GPU was not requested', () => {
    expect(gpuFallbackWarning(swift, false)).toBeNull();
    expect(gpuFallbackWarning('n/a', false)).toBeNull();
  });
});

describe('rendererOf', () => {
  it('reads the renderer on a fresh page and closes it', async () => {
    const page = { evaluate: vi.fn(async () => 'GPU-X'), close: vi.fn(async () => {}) };
    const browser = { newPage: vi.fn(async () => page) };
    await expect(rendererOf(browser)).resolves.toBe('GPU-X');
    expect(page.close).toHaveBeenCalledTimes(1);
  });
  it('closes the page and rejects when the probe throws', async () => {
    const page = { evaluate: vi.fn(async () => { throw new Error('probe broke'); }), close: vi.fn(async () => {}) };
    await expect(rendererOf({ newPage: async () => page })).rejects.toThrow('probe broke');
    expect(page.close).toHaveBeenCalledTimes(1);
  });
});
```

- [ ] **Step 2: Run them to verify they fail**

Run: `npx vitest run scripts/captureCore.test.js`
Expected: FAIL, with the new names undefined (`is not a function`, or `GPU_ARGS` undefined).

- [ ] **Step 3: Implement in `scripts/captureCore.mjs`**
- `GPU_ARGS` and `launchOptions`: return a fresh array copy.
- `gpuFallbackWarning`: SwiftShader is matched case-insensitively. Missing is `''`, `'n/a'`, `null` or `undefined`.
- `rendererOf`: `newPage()`, then `evaluate` a function that makes a canvas, gets `webgl`, reads `WEBGL_debug_renderer_info`, and returns `gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)`, or `'n/a'` when there is no gl or extension. Close the page in `finally`.
- Add a one-line *why* comment above `GPU_ARGS`: headless Chromium defaults to SwiftShader, where k = 2 frames cost 2-3x.

- [ ] **Step 4: Run them to verify they pass**

Run: `npx vitest run scripts/captureCore.test.js`
Expected: PASS.

- [ ] **Step 5: Mutation check.** Paste each failure into the report, then revert.
- (i) `launchOptions` returns `{ args: GPU_ARGS }` with no copy. Expected: "hands out a copy" fails.
- (ii) Drop the `softwareGl` check. Expected: "keeps Chromium defaults" fails.
- (iii) Remove the `finally` close. Expected: "closes the page and rejects" fails.

- [ ] **Step 6: Run the full suite.** Run `npm test > /private/tmp/claude-501/-Users-keithtimko-projects-tower-defense/8a95f03b-58d2-452c-b9a7-6b7e063ddf52/scratchpad/t79-task1.log 2>&1; echo EXIT $?`. Expected: `EXIT 0`. Report the test and file counts.

- [ ] **Step 7: Commit**

```bash
git add scripts/captureCore.mjs scripts/captureCore.test.js
git commit -m "feat(capture): GPU launch options and renderer probe helpers (#79)"
```

---

### Task 2: wire the harness, perf gate and release media to the shared GPU launch

**Files:**
- Modify: `scripts/capture.mjs`:
  - the header comment (usage lines 6-11);
  - `parseArgs` (about line 182);
  - `main` launch (about line 2519);
  - the `captureCore.mjs` import (line 43).
- Modify: `scripts/perf.mjs:50` (and its imports)
- Modify: `scripts/release-media.mjs:29,147`

**Interfaces:**
- Consumes: `GPU_ARGS`, `launchOptions`, `gpuFallbackWarning` and `rendererOf` from Task 1.

- [ ] **Step 1: `capture.mjs`**
- `parseArgs`: add `softwareGl: false` to the defaults, and `else if (a === '--software-gl') opts.softwareGl = true;`.
- Header usage: add `[--software-gl]` to the `npm run capture` line, plus one comment paragraph:
  > Chromium runs on the Metal GPU on macOS (GPU_ARGS), so phones render at their real k without SwiftShader's 2-3x frame cost (#79). --software-gl keeps Chromium's default software GL. The renderer in use prints as the first `GL:` line.
- `main`:
  ```js
  const launch = launchOptions({ platform: process.platform, softwareGl: opts.softwareGl });
  const browser = await chromium.launch(launch);
  ```
  Then, inside the existing `try` and before the device loop:
  ```js
  const renderer = await rendererOf(browser);
  console.log(`GL: ${renderer}`);
  const warn = gpuFallbackWarning(renderer, Boolean(launch.args));
  if (warn) console.log(warn);
  ```
  It is inside the `try` so that a throwing probe still closes the browser and server.

- [ ] **Step 2: `perf.mjs`.** Import `GPU_ARGS` from `./captureCore.mjs`, and launch with `{ args: GPU_ARGS }`. Its renderer check and `unmeasurableReason` stay as they are.

- [ ] **Step 3: `release-media.mjs`.** Delete its local `GPU_ARGS` constant and import the shared one from `./captureCore.mjs`. Merge it into the existing import from that module if there is one.

- [ ] **Step 4: Static checks**

Run: `for f in scripts/capture.mjs scripts/perf.mjs scripts/release-media.mjs; do node --check "$f" || echo "FAIL $f"; done; grep -n "use-angle=metal" scripts/*.mjs`
Expected: no `FAIL` lines. The grep prints exactly one line, in `scripts/captureCore.mjs`.

- [ ] **Step 5: Run the full suite.** Run `npm test > /private/tmp/claude-501/-Users-keithtimko-projects-tower-defense/8a95f03b-58d2-452c-b9a7-6b7e063ddf52/scratchpad/t79-task2.log 2>&1; echo EXIT $?`. Expected: `EXIT 0`.

This task is wiring only. The pure behaviour is pinned in Task 1, and the live A/B (controller) proves the wiring: the `GL:` line on head, nothing on base, and SwiftShader under `--software-gl`. No mutation step.

- [ ] **Step 6: Commit**

```bash
git add scripts/capture.mjs scripts/perf.mjs scripts/release-media.mjs
git commit -m "feat(capture): run the harness on the Metal GPU, --software-gl to opt out (#79)"
```
