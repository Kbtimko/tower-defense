# Perf report: flag a dirty tree, and always write it — design (#85, reporting half)

**Backlog:** #85 `[auto]` (raised by the 6.1 review). Self-approved under the `[auto]` rule. Scope is the triaged half: "the perf report should flag a dirty tree, and write a report even when setup fails". The heavier-scenario idea (`autosend=1` or a longer window) and the `rebake()` renderList growth stay in #85. They change what the gate measures, so they are not tidy-ups.

## The ask, literally

> `report.json` should flag a dirty tree, and a build/launch error before the run loop should still write a report.

## Verified (2026-11-28, `scripts/perf.mjs` at `5ce4365`)

- **Dirty tree.**
  - The gate rebuilds the capture build from the **working tree** by default, but the header and `report.json` carry only `git rev-parse --short HEAD`.
  - With uncommitted edits, the report names a commit whose code was not the code measured.
- **Setup errors.**
  - `build()`, `preview()` (with `strictPort`) and `chromium.launch()` run before the `try`. If one throws, for example when the port is busy, Vite fails, or a browser is missing, the script dies with an unhandled rejection.
  - In that case no `report.json` is written, even though the header comment says "report.json is always written".
  - A stale report from an earlier run is left in place and looks current.
- **Exit codes.** `perfExitCode([])` already returns 2 ("unmeasurable") for no results.

## Design

1. **`dirtyPaths(porcelain) → string[]`** (pure, `src/systems/perfVerdict.js`).
   - It parses `git status --porcelain` output: one path per non-empty line, with the two-letter status and its space dropped.
   - For a rename (`old -> new`) it keeps the new path.
   - Untracked files count, because an untracked source file can be imported into the build.
2. **`treeLabel(sha, dirty) → string`** (pure, same file).
   - With a clean tree it returns `sha`.
   - Otherwise it returns `` `${sha} + N uncommitted (a, b, c, …)` ``: the first three paths, then `…` if there are more.
   - It is used in the header line and the final verdict line.
3. **`report.json` gains `dirty: string[]`.** An empty array means clean. Dirtiness doesn't change the exit code: it is a label on the numbers, not a reason they're wrong.
4. **`perfExitCode(results, maxLoad, gateError = null)`** returns 2 when `gateError` is set, whatever the results say.
5. **`perf.mjs` structure.**
   - Build, preview, launch and the run loop all go inside one `try`.
   - A throw that reaches the outer `catch` (setup, or anything the per-run `catch` doesn't hold) is recorded as `gateError`, its first line only, and printed.
   - `finally` closes the browser and server only if they were created.
   - The report is then written as `{ sha, dirty, noBuild, at, code, gateError, budget, results }`.
   - _Added after the final review:_ `noBuild` is there because with `--no-build` the `sha` and `dirty` describe the tree now, not the tree the reused dist was built from. `at` is an ISO timestamp, so a report left by an aborted run can't pass for a fresh one on the same HEAD. An empty error message is recorded as `'unknown error'`, and `perfExitCode` treats any non-null `gateError` (even `''`) as 2.
   - The script exits with the code.

## Approaches

1. **Pure helpers + one outer try (chosen).** This matches `perfVerdict` / `perfExitCode`. The label and the exit-code rule are unit-tested, and a busy port reproduces the setup failure live.
2. **`process.on('unhandledRejection')` writing the report.** It's global and order-dependent, and the report could race with exit. Rejected.
3. **Exit code 1 for a dirty tree.** This would make every pre-commit run fail. The backlog asks to *flag* dirtiness, not fail on it. Rejected.

## Rulings (mine)

- **The whole tree, not only build inputs.** The label reports exactly what `git status` sees. A notes edit or this worktree's `D .claude/session-wrapped` will show up too. If wrong: the label is noisy. A follow-up could add a pathspec such as `src public index.html vite.config.js package*.json`.
- **Scope is the reporting half.** If wrong: the heavier scenario is a separate item, and #85 keeps it.
- **`gateError` keeps the first line only**, the same as the per-run `error`.

## Edge cases

| Case | Expected |
|---|---|
| clean tree | `dirty: []`, label is the bare sha |
| one modified file | `dirty: ['src/x.js']`, label `sha + 1 uncommitted (src/x.js)` |
| more than 3 paths | first three, then `…` |
| rename `R  a.js -> b.js` | `b.js` |
| untracked `?? new.js` | counted |
| empty / whitespace-only porcelain | `[]` |
| preview port busy (setup throws) | report written, `gateError` set, `results: []`, exit 2 |
| a setup error beside some results | exit 2 |
| no error, results clean | exit unchanged (0 / 1 / 2 as before) |
| `gateError === ''` | exit 2 |
| `--no-build` | `noBuild: true` in the report |
| still not written | `--runs` with no match (usage error), SIGINT, git missing: outside this spec |
