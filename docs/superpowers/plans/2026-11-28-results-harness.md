# Results-Screen Harness Checks Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:**
- The motion-off results probe waits for `rs-fade` to finish instead of sleeping 300 ms.
- The tall-composition audit also runs on the desktop1440 defeat screen.

**Architecture:** In both cases the browser measures and a pure, unit-tested verdict decides, following the pattern of `resultsProblems` and `marchTimeProblem`.

**Tech Stack:** Vanilla JS ES modules, Playwright (harness), Vitest.

**Spec:** `docs/superpowers/specs/2026-11-28-results-harness-design.md`

## Global Constraints

- Tolerance for centring is 2 px, inclusive (`Math.abs(offset) > 2` is a problem).
- The hang guard is `FADE_HANG_MS = 5_000`. It is a guard only; never compare elapsed time against it.
- No game code changes. Only `scripts/capture.mjs`, `scripts/captureCore.mjs`, `src/systems/resultsLayout.js` and their tests.
- Commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` (exactly this line, whatever your own model is). Stage explicit paths only. Never pipe test output through tail or head. Never `git stash`.

## Review Focus

1. A fade that has already finished before the page reads it (`fade: null`) must not fail, nor be reported as a hang.
2. A victory with stars measured as `null` must now FAIL. The old inline check passed it, because `Math.abs(undefined) > 2` is false.
3. The defeat call must sit inside `captureScreens`'s `try`, after the defeat `resultsAudit`, and be gated on `TALL_RESULTS_DEVICES`.

---

### Task 1: `tallCompositionProblems`, also run on the defeat (#56b)

**Files:**
- Modify: `src/systems/resultsLayout.js` (append the export)
- Test: `src/systems/resultsLayout.test.js` (add the import name and a new describe at the end)
- Modify: `scripts/capture.mjs`:
  - the `resultsLayout.js` import, about line 66;
  - `tallCompositionAudit`, about lines 1082-1095;
  - `captureScreens`, after `layout.push(await resultsAudit(page, deviceName, 'defeat'));`, about line 560.

**Interfaces:** Produces `tallCompositionProblems({ result, actionsColumn, starsOffset, chipsOffset }) → string[]`. The two offsets are numbers or `null`.

- [ ] **Step 1: Write the failing tests.** Add `tallCompositionProblems` to the existing import from `./resultsLayout.js`, then append:

```js
describe('tallCompositionProblems', () => {
  const tall = (over = {}) => ({ result: 'victory', actionsColumn: 'actions', starsOffset: 0, chipsOffset: 0, ...over });

  it('passes a centred tall victory, and ±2 px either side (inclusive)', () => {
    expect(tallCompositionProblems(tall())).toEqual([]);
    expect(tallCompositionProblems(tall({ starsOffset: 2, chipsOffset: -2 }))).toEqual([]);
  });

  it('passes a centred tall defeat without stars', () => {
    expect(tallCompositionProblems(tall({ result: 'defeat', starsOffset: null }))).toEqual([]);
  });

  it('flags the short tier on either result', () => {
    for (const result of ['victory', 'defeat']) {
      const p = tallCompositionProblems(tall({ result, actionsColumn: '2' }));
      expect(p, result).toHaveLength(1);
      expect(p[0], result).toMatch(/own column/);
    }
  });

  it('flags victory stars that are missing or off-centre', () => {
    expect(tallCompositionProblems(tall({ starsOffset: null }))).toEqual(['results: the stars row is missing']);
    const p = tallCompositionProblems(tall({ starsOffset: 3 }));
    expect(p).toHaveLength(1);
    expect(p[0]).toMatch(/stars row is 3 px off/);
  });

  it('flags a chip row that is missing or off-centre, on either result', () => {
    for (const result of ['victory', 'defeat']) {
      const extra = result === 'defeat' ? { starsOffset: null } : {};
      expect(tallCompositionProblems(tall({ result, ...extra, chipsOffset: null })), result).toEqual(['results: the chip row is missing']);
      const p = tallCompositionProblems(tall({ result, ...extra, chipsOffset: -7 }));
      expect(p, result).toHaveLength(1);
      expect(p[0], result).toMatch(/chip row is -7 px off/);
    }
  });
});
```

- [ ] **Step 2: Run to verify they fail.** `npx vitest run src/systems/resultsLayout.test.js`. Expected: the new describe FAILS (`tallCompositionProblems is not a function`); the existing tests pass.

- [ ] **Step 3: Implement** in `src/systems/resultsLayout.js`:

```js
// Spec 6.2's tall composition on the reference desktop: the actions stack under the
// caption (not their own column), and the stars (victory only; a defeat has none) and
// the chip row are centred on the stage. A row measured as null is missing, not a pass.
const CENTRE_TOLERANCE_PX = 2;

export function tallCompositionProblems({ result, actionsColumn, starsOffset, chipsOffset }) {
  const problems = [];
  if (actionsColumn === '2') problems.push('results: the actions sit in their own column (short tier), expected the tall stack');
  const centred = (name, offset, where) => {
    if (offset == null) problems.push(`results: the ${name} is missing`);
    else if (Math.abs(offset) > CENTRE_TOLERANCE_PX) problems.push(`results: the ${name} is ${offset} px off the stage centre, expected centred ${where}`);
  };
  if (result !== 'defeat') centred('stars row', starsOffset, 'under the banner');
  centred('chip row', chipsOffset, result === 'defeat' ? 'under the banner' : 'under the stars');
  return problems;
}
```

- [ ] **Step 4: Run again.** `npx vitest run src/systems/resultsLayout.test.js`. Expected: all PASS.

- [ ] **Step 5: Wire the harness** in `scripts/capture.mjs`:
  - Add `tallCompositionProblems` to the `../src/systems/resultsLayout.js` import.
  - Replace the body of `tallCompositionAudit`, keeping its signature and the `TALL_RESULTS_DEVICES` comment and const above it:

```js
async function tallCompositionAudit(page, deviceName, label) {
  const m = await page.evaluate(() => {
    const centre = r => r.left + r.width / 2;
    const q = sel => document.querySelector(sel);
    const stage = q('#results .rs-stage').getBoundingClientRect();
    const stars = q('#results-stars');
    const chips = [...document.querySelectorAll('#results .rs-chip')].filter(el => el.checkVisibility()).map(el => el.getBoundingClientRect());
    return {
      result: q('#results').dataset.result,
      actionsColumn: getComputedStyle(q('#results-actions')).gridColumnStart,
      starsOffset: stars?.checkVisibility() ? Math.round(centre(stars.getBoundingClientRect()) - centre(stage)) : null,
      chipsOffset: chips.length
        ? Math.round((Math.min(...chips.map(r => r.left)) + Math.max(...chips.map(r => r.right))) / 2 - centre(stage))
        : null,
    };
  });
  return { device: deviceName, label: `${label}-composition`, problems: tallCompositionProblems(m) };
}
```

  - In `captureScreens`, directly after `layout.push(await resultsAudit(page, deviceName, 'defeat'));`, add:

```js
    if (TALL_RESULTS_DEVICES.has(deviceName)) layout.push(await tallCompositionAudit(page, deviceName, 'defeat'));
```

  - Run `node --check scripts/capture.mjs`. Expected: no output, exit 0.

- [ ] **Step 6: Mutation check.**
  - In `tallCompositionProblems`, change `if (result !== 'defeat')` to `if (false)`. The stars test fails. Restore.
  - Delete the `centred('chip row', ...)` line. Only the chip-row test fails. Restore.

  Paste both raw outputs.

- [ ] **Step 7: Commit**

```bash
git add src/systems/resultsLayout.js src/systems/resultsLayout.test.js scripts/capture.mjs
git commit -m "test(capture): pin the tall results composition on the defeat too (#56b)"
```

### Task 2: the motion-off probe awaits `rs-fade` (#56a)

**Files:**
- Modify: `scripts/captureCore.mjs` (append the export)
- Test: `scripts/captureCore.test.js` (add the import name and a new describe at the end)
- Modify: `scripts/capture.mjs`:
  - the `./captureCore.mjs` import (line 43);
  - add `const FADE_HANG_MS = 5_000;` next to `FINISH_BOUND_MS` (about line 129), with a one-line why-comment;
  - in `reducedMotionResults`, the two lines starting `await page.waitForTimeout(RESULTS.fadeMs + 100);` and `const left = ...`, plus the `if (left.length) ...` line after them.

**Interfaces:** Produces `motionOffFadeProblem({ fadeMs, fade, leftAfter }) → string | null`. `fade` is `{ duration }` or `null`; `leftAfter` is `string[]`.

- [ ] **Step 1: Write the failing tests.** Add `motionOffFadeProblem` to the import from `./captureCore.mjs`, then append:

```js
describe('motionOffFadeProblem', () => {
  it('passes the configured fade with nothing left after it', () => {
    expect(motionOffFadeProblem({ fadeMs: 200, fade: { duration: 200 }, leftAfter: [] })).toBeNull();
  });

  it('passes a fade that had already finished before the read', () => {
    expect(motionOffFadeProblem({ fadeMs: 200, fade: null, leftAfter: [] })).toBeNull();
  });

  it('flags a fade of the wrong length', () => {
    expect(motionOffFadeProblem({ fadeMs: 200, fade: { duration: 450 }, leftAfter: [] }))
      .toBe('results rs-fade runs 450 ms with motion off, expected 200 ms');
  });

  it('flags anything still running after the fade, including a fade that never finished', () => {
    expect(motionOffFadeProblem({ fadeMs: 200, fade: { duration: 200 }, leftAfter: ['rs-stamp', 'rs-chip'] }))
      .toBe('results still running [rs-stamp, rs-chip] after rs-fade with motion off');
    expect(motionOffFadeProblem({ fadeMs: 200, fade: { duration: 200 }, leftAfter: ['rs-fade'] }))
      .toMatch(/still running \[rs-fade\]/);
  });
});
```

- [ ] **Step 2: Run to verify they fail.** `npx vitest run scripts/captureCore.test.js`. Expected: the new describe FAILS (`motionOffFadeProblem is not a function`).

- [ ] **Step 3: Implement** in `scripts/captureCore.mjs`:

```js
// With motion off the results run only the root rs-fade (#56a). The probe awaits that
// animation's own end instead of sleeping, so host load can't fail a correct page; the
// fade's length is checked instead of timed. `fade` is null when it had already
// finished before the page read it.
export function motionOffFadeProblem({ fadeMs, fade, leftAfter }) {
  if (fade && fade.duration !== fadeMs) return `results rs-fade runs ${fade.duration} ms with motion off, expected ${fadeMs} ms`;
  if (leftAfter.length) return `results still running [${leftAfter.join(', ')}] after rs-fade with motion off`;
  return null;
}
```

- [ ] **Step 4: Run again.** `npx vitest run scripts/captureCore.test.js`. Expected: all PASS.

- [ ] **Step 5: Wire the harness** in `scripts/capture.mjs`:
  - Add `motionOffFadeProblem` to the `./captureCore.mjs` import.
  - Add `FADE_HANG_MS`, as given under Files above.
  - In `reducedMotionResults`, replace the sleep, the `left` read and the `if (left.length)` throw with:

```js
  const settled = await page.evaluate(async hangMs => {
    const root = document.querySelector('#results');
    const fade = root.getAnimations().find(a => a.animationName === 'rs-fade');
    const duration = fade?.effect.getTiming().duration;
    // A cancelled fade rejects; the visibility check below catches a hidden screen.
    if (fade) await Promise.race([fade.finished.catch(() => {}), new Promise(r => setTimeout(r, hangMs))]);
    return {
      fade: fade ? { duration } : null,
      leftAfter: root.getAnimations({ subtree: true }).map(a => a.animationName ?? a.constructor.name),
    };
  }, FADE_HANG_MS);
  const fadeProblem = motionOffFadeProblem({ fadeMs: RESULTS.fadeMs, ...settled });
  if (fadeProblem) throw new Error(fadeProblem);
```

  - Leave the `if (!(await visible(page, '#results')) || ...)` line after it unchanged.
  - Run `node --check scripts/capture.mjs`. Expected: no output, exit 0.

- [ ] **Step 6: Mutation check.**
  - In `motionOffFadeProblem`, delete the `fade.duration !== fadeMs` line. The wrong-length test fails. Restore.
  - Change `leftAfter.length` to `false`. The still-running test fails. Restore.

  Paste both raw outputs.

- [ ] **Step 7: Run the full suite.** `npm run test`. Record the file count, test count and exit code.

- [ ] **Step 8: Commit**

```bash
git add scripts/captureCore.mjs scripts/captureCore.test.js scripts/capture.mjs
git commit -m "test(capture): the motion-off results probe awaits rs-fade instead of sleeping (#56a)"
```
