# `no-undef` lint over `scripts/` (#87) — design

**Ask (backlog #87, approved by the user 2026-12-11: "87 go"):** add ESLint with just the `no-undef` rule over `scripts/`, and fix whatever it finds.

## Why
#86 shipped `scripts/release-media.mjs` with `info` assigned in `recordClip` but declared only in another function, so it was a ReferenceError at runtime. It passed per-task review and the whole suite. `no-undef` catches that class of bug statically. Verified: linting the pre-fix file (`9f09c20^:scripts/release-media.mjs`) reports `'info' is not defined` at lines 115 and 120.

## Goals / non-goals
- Goal: `npm run lint` checks `scripts/**/*.{js,mjs,cjs}` for undefined references.
- Goal: the check actually runs. There is no CI, so it must ride `npm test`, which every session and every SDD implementer already runs.
- Non-goal: other rules, `src/`, formatting. A trial pass over `src/` with browser globals found hits only in test files and test helpers (vitest globals); that is follow-up #96.
- Anti-goal: blessing every browser global in Node code, which would hide undeclared `name`, `status`, `event` and the like.

## Findings of the trial run (ESLint 10.16.0, node globals only)
214 hits, all browser globals inside `page.evaluate()` callbacks that run in the page: `document` 98, `window` 86, `getComputedStyle` 11, `matchMedia` 10, `requestAnimationFrame` 6, `MutationObserver` 2, `location` 1. There are no real bugs, so "fix whatever it finds" means declaring those seven as globals.

## Approaches
1. **Node globals plus an explicit list of the seven page globals** (chosen). This keeps the check sharp: a new page global gets one line in the config, and the lint flags it until then.
2. Node and all of `globals.browser`. Zero upkeep, but it hides real undeclared names in Node code. Rejected (anti-goal).
3. `/* global document, window */` comments per file. That means 20-odd files touched and noise in every one. Rejected.

For enforcement:
- **A vitest test that runs the ESLint Node API** (chosen). It needs no CI, and the suite already gates every change.
- A pre-commit hook. It's another moving part, and it's skippable. Rejected.

## Design
- devDependencies: `eslint@10.16.0`, `globals@17.14.0`. These are the newest versions at least two weeks old; 10.17.0 was published the day of this spec. ESLint 10 requires Node ^20.19 / ^22.13 / >=24; the local Node is 20.20.1.
- `eslint.config.js` (flat config, repo root): one config object with `files: ['scripts/**/*.{js,mjs,cjs}']`, ES module, `globals.node` plus the seven page globals as `readonly`, and `rules: { 'no-undef': 'error' }`.
- `package.json` script: `"lint": "eslint scripts"`.
- `scripts/lint.test.js` (node environment) has four tests:
  - `scripts/` lints clean;
  - the #86 pattern is caught;
  - the seven page globals are allowed;
  - a browser global outside the list (`localStorage`) is still caught.
- CLAUDE.md commands table gains `npm run lint`.

## Edge cases
- A parse error in a script: ESLint reports it as a fatal message with `ruleId: null`, and the clean-lint test counts every message, not only `no-undef`.
- Shell and Python files in `scripts/`: outside the `files` glob, so not linted.
- Another checkout or worktree after merge: needs `npm install` before the suite, or the lint test fails at import.
