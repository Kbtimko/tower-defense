# Sleep-aware device checks Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A device check that failed because the machine slept runs again, or says so.

**Architecture:** A new module, `scripts/sleepWatch.mjs`, holds a heartbeat and a rerun wrapper with no Playwright in it. `scripts/capture.mjs` wraps each device's flow and screens run in it.

**Tech Stack:** Node 20 ES modules, Vitest 2.

**Spec:** `docs/superpowers/specs/2026-12-29-sleep-aware-checks-design.md`

## Global Constraints
- Tick 1,000 ms, limit 3,000 ms, one rerun at most.
- No existing timeout changes. Plain captures are not wrapped.
- Wording says "the Mac slept (or the harness was suspended)", since a stall looks the same.

## Review Focus
- A real failure on the rerun is hidden: the second result must be the one reported.
- The run throws: the timer must stop and the error must still reach `main`.
- A sleep that ends just before the run does, with no tick after it.
- Two sleeps in one run.
- The clock set backwards.

---

### Task 1: Watch for sleep, rerun once, report it

**Files:**
- Create: `scripts/sleepWatch.mjs`, `scripts/sleepWatch.test.js`
- Modify: `scripts/capture.mjs` (the device loop and the end of `main`, header comment)

**Interfaces (produces):**
- `SLEEP_TICK_MS = 1000`, `SLEEP_GAP_MS = 3000`
- `watchSleep({ now = Date.now } = {})` returns `{ stop() }`; `stop()` clears the timer and returns `sleptMs`. Each gap between ticks (and between the last tick and `stop`) of `SLEEP_GAP_MS` or more adds `gap - SLEEP_TICK_MS`. The timer is `unref`ed.
- `async runAwake(run, { failed, label, log = console.log, watch = watchSleep })`. `run()` gives a result object; `failed(result)` says whether it failed. Returns `{ ...result, sleptMs, attempts, sleepNote }`: `sleptMs` is the final attempt's, `sleepNote` is a string only when the final attempt failed and slept, else `null`. A throw counts as a failure; a final throw is rethrown, with the note appended to its message if that attempt slept.

- [x] **Step 1: Write failing tests** in `sleepWatch.test.js` (`// @vitest-environment node`, fake timers with a settable clock), one per edge case in the spec. `watchSleep`: no gap gives 0; a 2,999 ms gap gives 0; a 3,000 ms gap gives 2,000; two gaps of 10,000 give 18,000; a gap ending at `stop()` with no tick after it counts; a clock set backwards gives 0; no timer is left after `stop()`; the timer is unreferenced. `runAwake`, with a fake `watch`: failed + slept then pass gives the second result, `attempts: 2`, `sleepNote: null`, one log line naming the label and seconds; failed + slept twice gives `attempts: 2` and a note, and `run` is called exactly twice; failed + slept, then failed without sleeping gives no note; pass + slept is called once; failed without sleep is called once with no log; throw + slept then pass resolves; throw + slept twice rejects with the original message and the note; throw without sleep rejects with the same error object; `stop` is called for every attempt, also after a throw.
- [x] **Step 2: Run** `npx vitest run scripts/sleepWatch.test.js`. Expected: fails, module missing.
- [x] **Step 3: Implement `sleepWatch.mjs`.**
- [x] **Step 4: Wire `capture.mjs`.** Flow: `failed: r => !r.pass`. Screens: `failed: r => (r.layout?.length ?? 0) > 0 || r.problems.length > 0`, after checking what `captureScreens` really returns: use the condition that makes the run exit 1 or report problems today. At the end of `main`, print each `sleepNote` after the flow summary and layout lines. Add two or three lines to the header comment.
- [x] **Step 5: Run** the test file, `npx vitest run scripts`, and `npm run lint`. Expected: pass, exit 0.
- [x] **Step 6: Mutation check.** Report which named test fails for each: limit raised to 5,000; no final-gap check in `stop`; rerun on a pass; second attempt's failure swallowed; no `stop` after a throw.
- [x] **Step 7: Commit** `test(capture): rerun a device check the Mac slept through (#123)`
  Landed d206875. Review: the first failure's reason was lost on a rerun, fixed in 1d6e55e. For screens, a clean run also has `layout` entries, so "failed" means an entry with problems.

### Task 2: Prove it on a real run (controller)
- [x] **Step 1:** Run the iphone flow; suspend the harness and its browser (`SIGSTOP`) for longer than a step's timeout, then resume (`SIGCONT`). Expected: the failure is noticed, the device runs again and passes, exit 0.
  One 14 s freeze was noticed but failed nothing; repeated freezes did. The lid was then closed for real mid-run (`pmset`: 325 s): rerun, 19/19, exit 0.
- [x] **Step 2:** The same on the old harness. Expected: it fails with no explanation.
  It did, during a second real sleep (203 s).
- [x] **Step 3:** An undisturbed run: `attempts: 1`, `sleptMs: 0`.
