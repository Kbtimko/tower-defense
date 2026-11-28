# Results-screen harness checks — design (#56 a, b)

**Backlog:** #56 `[auto]` (3.6 results-screen follow-ups), sub-items (a) and (b). Self-approved under the `[auto]` rule. (c)–(f) stay in the backlog.

## The asks, literally

> (a) The desktop1440 reduced-motion probe is miscalibrated, not a regression. `captureReducedMotion` expects no animations `fadeMs + 100` = 300 ms after open; [the] 200-ms `rs-fade` finish[es] at median 342 ms [under load] … Proposed fix (keeps the proof, drops the race): await `rs-fade`'s `finished` promise, then assert no other animations remain. Not changed, per "never loosen timeouts".
> (b) `tallCompositionAudit` pins only the desktop1440 victory; pin the defeat screen too.

## Verified (2026-11-28, capture build of `1788928`, 1440×900)

- **(a)** `reducedMotionResults` (`scripts/capture.mjs`) sleeps `RESULTS.fadeMs + 100` ms, then requires `#results` to have no animations at all. With motion off, the open frame runs only `rs-fade` (duration 200 ms). On a quiet host (load 6.6) it finished **280 ms** after `__capture.end`, which is 20 ms inside the 300 ms sleep. Under load that margin goes, and the probe fails on a correct page.
- **(b)** `tallCompositionAudit` runs only after the victory (`capturePostWin`). The defeat (`captureScreens`, `05-defeat.png`) gets `resultsAudit` only. Measured on the defeat: the actions are in the tall stack (`grid-column-start` `actions`, not `2`), stars are `display:none`, and the four chips' union is centred at **0 px** off the stage centre (the victory's is also 0, and its stars are 0).

## Design

**(a)** Replace the sleep with the animation's own end:
1. On the page, find `rs-fade` on `#results` (root only). Read its `effect.getTiming().duration`. Await `finished`, raced against a 5 s hang guard (`FADE_HANG_MS`). A rejected `finished` (cancelled) is swallowed; the visibility check that follows catches a hidden screen.
2. Read what is still animating under `#results` (subtree).
3. A pure verdict, `motionOffFadeProblem({ fadeMs, fade, leftAfter })` in `scripts/captureCore.mjs`, returns a message or `null`:
   - `fade` present with `duration !== fadeMs`: the fade is not the configured length (this keeps the old check's "it's a 200 ms fade" proof, without timing it).
   - `leftAfter` not empty: something still runs after the fade (an infinite or hung `rs-fade` lands here through the hang guard).
   - `fade === null` (already finished before the read, possible under heavy load) only skips the duration check. The open-frame check above still proves `rs-fade` was the only animation.

**(b)** A pure verdict, `tallCompositionProblems({ result, actionsColumn, starsOffset, chipsOffset })` in `src/systems/resultsLayout.js`, next to `resultsProblems`:
- `actionsColumn === '2'`: the short tier (the existing message).
- Victory only: `starsOffset` null, or |offset| > 2 px: stars missing or off-centre (the existing check; null is now a problem, not a pass).
- Both results: the chip row's union (`min left`, `max right` of the visible `.rs-chip`s) null, or |offset| > 2 px: "chips missing" or off-centre. This is the spec 6.2 line "four chips centred below the stars". On defeat it is the only centring cue, since there are no stars.

`tallCompositionAudit` measures and calls the verdict. `captureScreens` also calls it after the defeat's `resultsAudit` when `TALL_RESULTS_DEVICES` has the device.

## Approaches

1. **Pure verdicts + page measurement (chosen).** Matches `resultsProblems` / `marchTimeProblem`: the browser measures, a unit-tested function decides. Each fix gets a failing test first.
2. Inline the new checks in `capture.mjs` only. Less code, but the harness has no unit tests, so nothing would prove the checks can fail except a live sabotage.
3. (a) Lengthen the sleep. Rejected: it's the "loosen a timeout" the backlog item forbids, and it would still race.

## Rulings (mine)

- **The 5 s hang guard is not a timing assertion.** It only stops a never-finishing fade from hanging the run; the duration check carries the proof. If wrong: nothing; a fade that long already fails the duration check.
- **Chips centring is added for victory too.** The spec puts both rows centred; it costs one comparison. If wrong: a victory fails the audit on a layout the user approved; drop the victory branch.
- **The 2 px tolerance is the existing stars tolerance.** Both measure 0 today.

## Edge cases

| Case | Expected |
|---|---|
| (a) fade 200 ms, nothing left after it | no problem |
| (a) fade length ≠ `RESULTS.fadeMs` | problem names both lengths |
| (a) another animation still running after the fade | problem lists it |
| (a) fade already finished before the read (`fade: null`), nothing left | no problem |
| (a) fade never finishes (hang guard) | `rs-fade` is in `leftAfter`, so a problem |
| (b) victory, tall, centred | `[]` |
| (b) defeat, tall, chips centred, stars null | `[]` (stars not judged) |
| (b) actions in column `2` (either result) | short-tier problem |
| (b) victory with stars null | stars-missing problem |
| (b) chips null or off by more than 2 px (either result) | chips problem |
| (b) offset exactly ±2 px | no problem (inclusive, as today) |
