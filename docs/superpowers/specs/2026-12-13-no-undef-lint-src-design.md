# #96 — extend the `no-undef` lint to `src/`

**Status:** approved 2026-12-13 (`[auto]` item, self-approved)

## Intent

#87 put ESLint's `no-undef` over `scripts/` after #86 shipped a ReferenceError that no test executed. `src/` holds the game itself, and it went unlinted. A bare undeclared name in a rarely run branch would show up only as a runtime crash in the deployed game. Extend the same rule, enforced by the same suite test, to `src/`.

## Goals

- `npm run lint` covers `scripts/` and `src/`, and `npm test` fails on any undefined reference in either.
- Each kind of file in `src/` sees only the globals that really exist where it runs:

| Files | Runs in | Globals |
|---|---|---|
| Game code: `src/**/*.js` except the next two rows | browser (Vite bundle) | `globals.browser` |
| Node tooling: `src/assets/**/*.js`, `src/systems/itchPackage.js` | Node, imported by `scripts/` | `globals.node` |
| Tests and helpers: `src/**/*.test.js`, `src/**/*.testutil.js`, `src/scenes/gameSceneHarness.js` | Vitest (jsdom or node) | `globals.browser` + `globals.node` + `globals.vitest` |

- The suite's clean-lint test reads its targets from `package.json`'s `lint` script, so the npm script and the test cannot drift apart.

## Non-goals and anti-goals

- No other rules, and no `no-restricted-globals` for confusing browser names (`name`, `status`, `event`). In browser code those names really exist, so they don't throw a ReferenceError, which is the class of bug this lint targets. Out of scope.
- Root config files (`vite.config.js`, `eslint.config.js`) stay unlinted.
- **Anti-goal:** game code must not see Node globals. `process` does not exist in the Vite bundle, so `process.env.X` in game code is exactly the runtime crash this lint must catch.
- **Anti-goal:** Node tooling must not see browser globals.

## Findings (trial run, 2026-12-13)

481 files, one hit: `src/assets/candidates.js:12` uses `process.env` / `process.cwd()`. It is Node tooling, imported only by `scripts/` and tests, so the Node row covers it. No game code imports `src/assets/*` or `itchPackage.js`. Both test helpers use vitest globals. There are no source changes; this is config plus tests.

## Approaches

1. **Per-kind globals (chosen):** three config objects as in the table above. Accurate per runtime and catches `process` in game code.
2. One object giving all of `src/` browser + Node + vitest. Simpler, but it blesses `process` and `describe` in shipped game code, so it misses exactly the crash class above.
3. Use `eslint-plugin-vitest` or env comments per file. Extra dependency or per-file noise for no gain over `globals.vitest`.

## Design notes

- Flat config merges `languageOptions.globals` across matching objects. The game-code object must therefore `ignores` the Node-tooling paths, or those files would get browser globals as well. The test-file object adds all three sets, so tests under `src/assets/` keep browser and vitest globals.
- New test helper files named anything other than `*.testutil.js` get game-code globals and fail loudly on `vi`/`describe`. That's acceptable; the fix is renaming the file or adding it to the list.

## Left to the builder

Test names and fixture paths, and the `CLAUDE.md` command-table wording.
