# Art pipeline v2 minors — design (#71 a, g, h)

**Backlog:** #71 `[auto]` (4.0 deferred minors), sub-items (a), (g) and (h), as triaged. Self-approved under the `[auto]` rule. (b)–(f), (i) and (j) stay in the backlog.

## The asks, literally

> (a) `--job`/`--candidates` arg validation; unguarded `JSON.parse` of job/picks files.
> (g) README undo restores all of `src/data` (narrow to the two files).
> (h) Python unittests are not in `npm test`.

## Verified (2026-11-29, `06ab81b`)

**(g) Already done.** Commit `4f6f915` (4.1b) narrowed the README undo to the named files: `src/data/sprites.js`, `spriteVariants.js`, `sprite2x.js` and `scripts/art/facing.json`. Closed with no change.

**(a)** Measured live, with a corrupt `scripts/art/jobs/zz-corrupt.json` and a corrupt reroll file:

| Command | Today |
|---|---|
| `npm run art -- --job zz-corrupt` | exit 1, an uncaught `SyntaxError` stack trace from `<anonymous_script>`; the file isn't named |
| `npm run art -- --job smoke --reroll <corrupt>` | the same |
| `npm run art:apply -- <picks for zz-corrupt>` | the same |
| `npm run art:review -- zz-corrupt` | exit 1, `Unexpected token '}' … is not valid JSON`; the file isn't named |
| `npm run art -- --job --dry-run` | "No job file at …/jobs/--dry-run.json": the flag was taken as the batch |
| `npm run art -- --job smoke --candidates --dry-run` | "candidates must be 1-16": `--dry-run` was taken as the count |

- `picks.json` is already guarded in `apply.mjs`'s `main` ("cannot read <path>: …").
- `readMetas` already guards each candidate `.json`.
- The unguarded reads are:
  - the job file (`runJob`, `prepareApply`, `buildReview`);
  - the reroll file (`runJob`);
  - `scripts/art/facing.json` (`loadFacing`, used by all three).
- A non-numeric `--candidates` value is already rejected by `resolveJob`.

**(h)** `scripts/art/test_normalize.py`, `test_prepare_review.py` and `test_build_sheets.py` hold 55 tests. They pass under both `/usr/bin/python3` (3.9) and the PATH `python3` (anaconda) in about 1.6 s. Running them writes `__pycache__/` into `scripts/` and `scripts/art/`, which are not ignored.

## Design

**(a)**
1. **`readJson(path)`** in a new `scripts/art/readJson.mjs`. It returns the parsed value, or throws an `Error` that names the file:
   - `cannot read <path>: <reason>` when the read fails;
   - `<path> is not valid JSON: <reason>` when the parse fails.
2. **Callers:**
   - `loadFacing` uses it.
   - `runJob` reads the job and facing inside one `try`. On a throw it logs the message and returns 1, before any cache directory is made. The reroll file gets the same treatment.
   - `prepareApply` does the same for the job and facing, returning `fail([message])`.
   - `buildReview` uses `readJson` for the job. Its throw already reaches `main`, which prints it.
   - The `picks.json` read in `apply.mjs` stays as it is.
3. **`jobArgProblems(argv) → string[]`** in a new `scripts/art/jobArgs.mjs`. Each of `--job`, `--candidates`, `--reroll`, `--cache` and `--port` that is present must be followed by a value that doesn't start with `--`. Otherwise the problem is `--<name> needs a value`, listed in that order. The `--job` branch of `generate-art.mjs` prints the problems and a usage line, then exits 1, before importing `runJob`.

**(h)** A new `scripts/art/pythonSuite.test.js` (node env) runs `python3 -m unittest discover -v -s scripts/art -p 'test_*.py'` with `PYTHONDONTWRITEBYTECODE=1`. It asserts:
- python3 started;
- exit status 0, with the tail of the output as the failure message;
- `Ran N tests` with N > 0;
- every `test_*.py` file in the directory (derived, not listed) appears in the verbose output.

## Approaches

1. **One `readJson` helper + a pure arg check + a vitest wrapper for the Python suite (chosen).** Each CLI keeps its own way of reporting errors; only the message changes. The Python suite runs inside `npm test` and is counted there.
2. Guard each `JSON.parse` inline. That means five copies of the same try/catch with slightly different messages. Rejected.
3. (h) Chain `&& python3 -m unittest …` onto the `test` script. `npx vitest run` would still skip Python, and a failure there would show up as a separate tool's exit code. Rejected.

## Rulings (mine)

- **`npm test` now needs `python3` with Pillow and numpy.** A missing interpreter fails the suite; it isn't skipped, because a skip reads as a pass. This is the only machine that runs the suite: there's no CI, and Vercel only builds. If wrong: on a machine without Python, change the wrapper to skip with a warning.
- **The PATH `python3`**, the same interpreter `runJob`'s `prepare_review.py` spawn uses.
- **`applyExec.mjs`'s two reads stay.** Its facing read runs right after `prepareApply` has parsed the same file, and its `fromJson` read is a step input that the plan writes. If wrong: a corrupt file in that window still prints a bare SyntaxError.
- (i) and (j), the Python output noise, are out of scope. The wrapper captures the noise anyway, so `npm test` output stays clean.

## Edge cases

| Case | Expected |
|---|---|
| valid JSON | parsed value |
| corrupt JSON | error naming the path, "is not valid JSON" |
| missing file | error naming the path, "cannot read" |
| `runJob` with a corrupt job, facing or reroll file | logs the message, returns 1, writes no candidates |
| `prepareApply` with a corrupt job or facing file | `errors: [message]`, `steps: []` |
| `buildReview` with a corrupt job | rejects with the message |
| `--job` last, or followed by `--…` | `--job needs a value` |
| several value flags missing | one problem each, in flag order |
| good args, or flags absent | `[]` |
| Python suite fails, or a test file runs no tests | the vitest test fails, naming the cause |
| after `npm test` | no `__pycache__/` in `scripts/` |
