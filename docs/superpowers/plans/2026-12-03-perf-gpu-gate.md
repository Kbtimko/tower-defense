# Perf Gate GPU Contention Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `npm run perf` marks a run unmeasurable (exit 2) when another process holds the GPU before or after that run.

**Architecture:** Pure helpers in `src/systems/perfVerdict.js` (parse, median, reason) with the threshold in `PERF_BUDGET.gpu`. Then `scripts/perf.mjs` samples `ioreg` before and after each run and applies them.

**Tech Stack:** Node ES modules, Playwright, Vitest 2.

**Spec:** `docs/superpowers/specs/2026-12-03-perf-gpu-gate-design.md`

## Global Constraints

- `PERF_BUDGET.gpu` is exactly `{ maxBusy: 50, samples: 5, gapMs: 300 }`.
- The reason text is exactly `` `GPU ${median}% busy ${when} the run (>= ${maxBusy}%): another process is using the GPU` ``, where `when` is `'before'` or `'after'`.
- Contention is `median >= maxBusy`. A null median never blocks.
- The median ignores non-finite samples and takes the lower middle for an even count.
- Never run `npm run perf`, `node scripts/perf.mjs` or `capture.mjs` in tasks. The controller runs them live.
- Commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

- **An unreadable counter must not block the gate:** `ioreg` missing, the key absent, or all samples null (Task 1 tests, plus Task 2 `sampleGpu` catching errors).
- **A desktop spike must not block:** one high sample among low ones (Task 1 median test).
- **After-run contention must keep the run's measured numbers** and still exit 2 (Task 1 `perfExitCode` test, Task 2 wiring).
- **No after-sample on a run that is already unmeasurable,** so its first reason is not overwritten (Task 2).

---

### Task 1: GPU helpers and budget

**Files:**
- Modify: `src/data/perfBudget.js` (add `gpu`)
- Modify: `src/systems/perfVerdict.js` (add three exports)
- Test: `src/systems/perfVerdict.test.js`

**Interfaces:**
- Produces:
  - `PERF_BUDGET.gpu: { maxBusy: number, samples: number, gapMs: number }`
  - `gpuBusyPercent(ioregText: string) → number | null`
  - `gpuMedian(samples: Array<number | null>) → number | null`
  - `gpuContentionReason(median: number | null, maxBusy: number, when: 'before' | 'after') → string | null`

- [ ] **Step 1: Write the failing tests.** Append them to `perfVerdict.test.js`:

```js
import { gpuBusyPercent, gpuMedian, gpuContentionReason } from './perfVerdict.js';
describe('GPU contention (#90)', () => {
  it('budget: busy at 50%, median of 5 samples 300 ms apart', () =>
    expect(PERF_BUDGET.gpu).toEqual({ maxBusy: 50, samples: 5, gapMs: 300 }));
  it('reads Device Utilization % from ioreg, null when absent', () => {
    const text = '  | |   "PerformanceStatistics" = {"Tiler Utilization %"=7,"Device Utilization %"=23,"Renderer Utilization %"=19}';
    expect(gpuBusyPercent(text)).toBe(23);
    expect(gpuBusyPercent('"Tiler Utilization %"=7')).toBeNull();
    expect(gpuBusyPercent('')).toBeNull();
  });
  it('takes the median of the finite samples, lower middle for an even count', () => {
    expect(gpuMedian([12, 90, 14, 13, 95])).toBe(14);
    expect(gpuMedian([91, 95, 89, 30, 99])).toBe(91);
    expect(gpuMedian([null, 60, null])).toBe(60);
    expect(gpuMedian([10, 20, 60, 70])).toBe(20);
    expect(gpuMedian([null, null])).toBeNull();
    expect(gpuMedian([])).toBeNull();
  });
  it('names contention at or over the limit, and when it was seen', () => {
    expect(gpuContentionReason(91, 50, 'before')).toBe('GPU 91% busy before the run (>= 50%): another process is using the GPU');
    expect(gpuContentionReason(50, 50, 'after')).toBe('GPU 50% busy after the run (>= 50%): another process is using the GPU');
    expect(gpuContentionReason(49, 50, 'before')).toBeNull();
  });
  it('never blocks on an unreadable counter', () => {
    expect(gpuContentionReason(null, 50, 'before')).toBeNull();
  });
  it('a run marked unmeasurable after passing still makes the gate exit 2', () => {
    const passedThenBusy = { load: 2, fps: 60, p95: 16.8, failures: [], unmeasurable: gpuContentionReason(95, 50, 'after') };
    expect(perfExitCode([passedThenBusy], 6)).toBe(2);
  });
});
```

- [ ] **Step 2: Run them to verify they fail.**
Run: `npx vitest run src/systems/perfVerdict.test.js`
Expected: FAIL, with the new names undefined (`is not a function`) and `PERF_BUDGET.gpu` undefined.

- [ ] **Step 3: Implement.**
- In `perfBudget.js`, add `gpu: { maxBusy: 50, samples: 5, gapMs: 300 }`, with a one-line *why* comment: idle reads 12-32% and a foreign GPU job reads 89-100%.
- In `perfVerdict.js`, add the three functions, each with a one-line *why* comment, following the Interfaces and Global Constraints.

- [ ] **Step 4: Run them to verify they pass.**
Run: `npx vitest run src/systems/perfVerdict.test.js`
Expected: PASS.

- [ ] **Step 5: Mutation check.** Paste each failure into the report, then revert.
- (i) Use `>` instead of `>=` in `gpuContentionReason`. Expected: "names contention at or over the limit" fails.
- (ii) Make `gpuMedian` take the mean. Expected: "takes the median" fails.
- (iii) Make `gpuMedian` keep nulls (sort them as 0). Expected: "takes the median" fails on `[null, 60, null]`.

- [ ] **Step 6: Run the full suite.** Run `npm test > /private/tmp/claude-501/-Users-keithtimko-projects-tower-defense/8a95f03b-58d2-452c-b9a7-6b7e063ddf52/scratchpad/t90-task1.log 2>&1; echo EXIT $?`. Expected: `EXIT 0`. Report the test and file counts.

- [ ] **Step 7: Commit**

```bash
git add src/data/perfBudget.js src/systems/perfVerdict.js src/systems/perfVerdict.test.js
git commit -m "feat(perf): GPU utilisation parse, median and contention reason (#90)"
```

---

### Task 2: sample the GPU before and after each perf run

**Files:**
- Modify: `scripts/perf.mjs`:
  - the header comment (lines 2-13);
  - the imports (line 25);
  - the run loop (lines 52-103);
  - the final message (line 114).

**Interfaces:**
- Consumes: `PERF_BUDGET.gpu`, `gpuBusyPercent`, `gpuMedian` and `gpuContentionReason` from Task 1.

- [ ] **Step 1: `sampleGpu()`.** Add `async function sampleGpu()` at module level. It returns an array of `B.gpu.samples` readings, taken `B.gpu.gapMs` apart (no wait after the last). Each reading is `gpuBusyPercent(execFileSync('ioreg', ['-r', '-d', '1', '-c', 'IOAccelerator'], { encoding: 'utf8' }))`. A reading that throws counts as `null`. Add a one-line *why* comment: CPU load can't see another process holding the GPU (#90).

- [ ] **Step 2: Before each run.** Right after the load check, and before `let ctx;`:
  ```js
  r.gpuBefore = gpuMedian(await sampleGpu());
  const busyBefore = gpuContentionReason(r.gpuBefore, B.gpu.maxBusy, 'before');
  if (busyBefore) { r.unmeasurable = busyBefore; console.error(`map ${mapId} ${run.id}: ${busyBefore}: the numbers would measure the other process, not the game`); break runLoop; }
  ```

- [ ] **Step 3: After each run.** Immediately after the run's `try { … } catch { … } finally { … }` block, still inside the loop body:
  ```js
  if (!r.unmeasurable) {
    r.gpuAfter = gpuMedian(await sampleGpu());
    const busyAfter = gpuContentionReason(r.gpuAfter, B.gpu.maxBusy, 'after');
    if (busyAfter) { r.unmeasurable = busyAfter; console.error(`map ${mapId} ${run.id}: ${busyAfter}: its numbers may measure the other process`); break runLoop; }
  }
  ```
  A software-GL `break runLoop` inside the `try` never reaches this, which is correct.

- [ ] **Step 4: Words.**
- Header: in the exit-2 list, add "another process holding the GPU before or after a run (PERF_BUDGET.gpu)".
- Final message index 2: `'perf gate UNMEASURABLE (host load, GPU contention, software GL, a run errored, or the gate failed to start)'`.

- [ ] **Step 5: Static checks.**
Run: `node --check scripts/perf.mjs; echo EXIT $?`
Expected: `EXIT 0`.

- [ ] **Step 6: Run the full suite.** Run `npm test > /private/tmp/claude-501/-Users-keithtimko-projects-tower-defense/8a95f03b-58d2-452c-b9a7-6b7e063ddf52/scratchpad/t90-task2.log 2>&1; echo EXIT $?`. Expected: `EXIT 0`.

This task is wiring only. Task 1 pins the pure behaviour, and the controller's live runs prove the wiring: clean, contention before, contention during, and base vs head. No mutation step.

- [ ] **Step 7: Commit**

```bash
git add scripts/perf.mjs
git commit -m "feat(perf): refuse runs while another process holds the GPU (#90)"
```
