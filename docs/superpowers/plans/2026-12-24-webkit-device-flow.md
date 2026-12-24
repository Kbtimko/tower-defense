# WebKit Device Flow Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The iPhone and iPad device flows run in WebKit instead of Chromium.

**Architecture:** A pure function picks the engine for a device and mode; `main()` in `scripts/capture.mjs` launches one browser per engine on demand. The map-select audit learns when the fullscreen button must be hidden.

**Tech Stack:** Playwright 1.64 (chromium, webkit), Vitest.

**Spec:** `docs/superpowers/specs/2026-12-24-webkit-device-flow-design.md`

## Global Constraints
- No game code changes (`src/` is touched only for harness-only pure logic, if at all). No new dependencies.
- No loosened timeouts or expectations beyond the fullscreen button.
- `--screens` and plain captures behave exactly as before.

## Review Focus
- A Chromium device where the fullscreen button is missing must still fail.
- A missing WebKit install must fail loudly, never fall back.
- Browsers and the server close when a launch or a device fails.

### Task 1: Engine per device

**Files:**
- Modify: `scripts/captureCore.mjs`, `scripts/captureCore.test.js`, `scripts/capture.mjs`, `README.md`

**Interfaces:**
- Produces: `engineFor(device, { flow }): 'chromium' | 'webkit'` and `fullscreenButtonProblems({ supported, visible }): string[]` in `scripts/captureCore.mjs`.

- [x] **Step 1:** Failing tests: `engineFor` for every entry in `DEVICES`, in flow mode and not; `fullscreenButtonProblems` for all four combinations of supported and visible; launch options for WebKit carry no arguments on macOS.
- [x] **Step 2:** Implement, and use them in `main()` and in the map-select audit. The other map-select targets keep their existing rules.
- [x] **Step 3:** Update the header comment and README.
- [x] **Step 4:** Run the capture tests, lint, then `npm run matrix -- --devices iphone` and `-- --devices desktop`, one at a time. Commit (`test: run the iPhone and iPad device flows in WebKit (#118)`).

### Task 2: Live proof (controller)
- [x] **Step 1:** Full suite, then the full matrix three times.
- [x] **Step 2:** Make the game show the fullscreen button where it is unsupported: iphone must fail. Restore.
- [x] **Step 3:** `--screens` on iphone gives the same result as before the change.

Landed: 288bc2b, review clean (3 Minor). The full matrix passed 1 of 3 runs; both failures were pixel runs that the Mac slept through (backlog #123).
