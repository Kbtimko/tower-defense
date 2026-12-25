# Save Tools Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Players can copy, load and reset their progress from Settings.

**Architecture:** A pure codec (`saveCode.js`) turns progress into text and validates text back. `SaveManager` gains three methods over it. A small controller (`SaveTools.js`) runs the panel's buttons, created and torn down by `SettingsOverlay`.

**Tech Stack:** Vanilla ES modules, Vitest with jsdom.

**Spec:** `docs/superpowers/specs/2026-12-24-save-tools-design.md`

## Global Constraints
- No new dependencies. Status and button copy verbatim from the spec.
- Settings are never exported, imported or reset.
- No value from a code reaches storage without the spec's check. Never put code content in `innerHTML`.
- Do not change `_normalize` or the save version.

## Review Focus
- A chat app wraps the code or adds spaces: it still loads.
- A hand-edited code with 99 stars or unknown upgrades: clamped and filtered, never stored raw.
- A double tap on Reset: the first tap must not erase; the armed state is visible.
- Storage refuses the write: old progress survives in storage and in memory, and there is no reload.
- Reopening the panel after arming: disarmed, text box empty, one listener per button.

### Task 1: Codec and SaveManager methods

**Files:**
- Create: `src/systems/saveCode.js`, `src/systems/saveCode.test.js`
- Modify: `src/systems/SaveManager.js`, `src/systems/SaveManager.test.js`

**Interfaces:**
- Produces:
  - `encodeProgress(progress: object): string`
  - `decodeProgress(text: string, { maxVersion, mapCount }): { ok: true, progress } | { ok: false, reason: 'invalid' | 'newer' }`
  - `SaveManager.exportCode(): string`
  - `SaveManager.readCode(text): { ok: true, stars: number, mapsCleared: number, progress } | { ok: false, reason }` (writes nothing)
  - `SaveManager.replaceProgress(progress): boolean` and `SaveManager.resetProgress(): boolean` (`false` when storage refuses, with `_data` restored)
  - `progress` = `{ version, maps, records, upgrades, stats, selectedHeroId, seenStoryBeats }`

- [x] **Step 1:** Write `saveCode.test.js`: round trip of a full progress object is deep-equal; whitespace and newlines inside the code are ignored; each `invalid` case in the spec; `newer`; stars `[99,-1,1.5,…]` give `3,0` and `invalid` for a non-integer; unknown and duplicate upgrades dropped; negative, NaN and string stats become 0 and unknown stat keys are dropped; bad hero gives `rael`; `__proto__` and over-long beat ids dropped; no `settings` key in the output even when the code carries one; non-string input is `invalid`.
- [x] **Step 2:** Run it. Expected: FAIL, module missing.
- [x] **Step 3:** Implement `saveCode.js`. Encode through `TextEncoder` so non-Latin text cannot throw in `btoa`.
- [x] **Step 4:** Add SaveManager tests: a code from one save loads into a fresh one with equal stars, records, upgrades, stats, hero and beats; the target's own `settings` stay; `readCode` writes nothing; reset gives the fresh progress and keeps settings; a stale second instance sees the replaced save; with `setItem` throwing, both writers return `false` and `getStars` still gives the old value.
- [x] **Step 5:** Implement, run both files (PASS), check each new test fails when its rule is removed (clamp, upgrade filter, settings kept, storage failure), commit (`feat: save codes and progress reset in SaveManager (#109)`).

### Task 2: Settings panel

**Files:**
- Create: `src/ui/SaveTools.js`, `src/ui/SaveTools.test.js`
- Modify: `src/ui/SettingsOverlay.js`, `src/ui/SettingsOverlay.test.js`, `index.html` (panel markup after the auto-send row, CSS next to the `.settings-*` rules and in the short-phone media block), `scripts/capture.mjs` (`SETTINGS_TARGETS` gains `.save-tools button`)

**Interfaces:**
- Consumes: the four `SaveManager` methods of Task 1.
- Produces: `new SaveTools({ save, root, clipboard, reload })` with `open()` and `close()`. `SettingsOverlay` builds it from `registry.get('save')`, `#save-tools`, `navigator.clipboard` and `() => location.reload()`, and calls both from its own `open()` and `close()`. It does nothing when the markup or the save is missing.
- Markup ids: `#save-tools`, `#save-copy`, `#save-load`, `#save-reset`, `#save-code` (textarea, `aria-label="Save code"`), `#save-status`.

- [x] **Step 1:** Write `SaveTools.test.js` against the shipped markup (`loadShippedDOM`): every status string and button label in the spec; refused and missing clipboard; first press never writes; armed press writes then reloads exactly once; editing, another button and close each disarm; storage failure shows its message and does not reload; keydown in the textarea does not reach `window` except Escape; open, close, open leaves one listener per button.
- [x] **Step 2:** Run it (FAIL), implement, run again (PASS).
- [x] **Step 3:** CSS: buttons use `.ui-btn` and wrap in one row at 44 px high on coarse pointers; the block spans both columns on short phones; textarea and status at least 12 px.
- [x] **Step 4:** Run the SettingsOverlay, SaveTools, typeFloor, kitRollout and themeCss tests, lint and build. Mutation-check disarming, the single reload and the settings-kept path. Commit (`feat: copy, load and reset progress from Settings (#109)`).

### Task 3: Live proof (controller)
- [x] **Step 1:** Production build, two clean browser profiles, desktop and phone sizes: the spec's "Done when", with screenshots of each state.
- [x] **Step 2:** Full suite, then the desktop and iphone device flows.

_Landed: Task 1 in 25fc725 (review clean), Task 2 in c533234 plus 221abb4 (review found a double press could erase the save and a text drag closed the panel; both fixed, re-review clean). Live 28/28, suite 4,691, desktop 17/17, iphone 18/18._
