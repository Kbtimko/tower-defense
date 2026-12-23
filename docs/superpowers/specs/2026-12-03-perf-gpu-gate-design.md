# Perf gate sees GPU contention — design (#90)

**Backlog:** #90 `[auto]`, raised 2026-11-30 by the #164 perf run. Self-approved under the `[auto]` rule.

## The ask, literally

> `npm run perf` gates on the CPU load average (`maxLoad` 6) and refuses SwiftShader, but cannot see another process saturating the GPU. Another project's Draw Things image job held the M4 GPU at 100% and turned a clean build into 28-52 fps "failures". Check before and during runs: `ioreg -r -d 1 -c IOAccelerator` `Device Utilization %` (and/or Draw Things clients on TCP 7860), and refuse or mark the run unmeasurable like `unmeasurableReason`. Idle desktop GPU reads 0-4%; a Metal capture of our own pushes it to ~25-36%, so sample before launching.

## Verified (2026-12-03, `1df88c2`)

- `scripts/perf.mjs` opens one browser for the whole gate. Before each run it reads `os.loadavg()[0]`; at `>= maxLoad` it logs and `break runLoop`s, and `perfExitCode` returns 2.
- `unmeasurableReason` (`src/systems/perfVerdict.js`) refuses software GL; the run gets `r.unmeasurable` and the loop breaks. `perfExitCode` already returns 2 for any `r.unmeasurable`.
- Limits live in `src/data/perfBudget.js` (`PERF_BUDGET`).
- `ioreg -r -d 1 -c IOAccelerator` prints `"Device Utilization %"=N` on this M4.
- **Measured utilisation:** idle with a normal desktop, 12-32% (12 samples over 6 s, 2026-12-03); the Draw Things job, 89-100% (2026-11-30); our own capture run adds ~25-36%.

## Design

1. **`PERF_BUDGET.gpu = { maxBusy: 50, samples: 5, gapMs: 300 }`.** 50% sits above every idle reading and well below the contention readings.
2. **Pure helpers in `perfVerdict.js`:**
   - `gpuBusyPercent(ioregText) → number | null`: the first `"Device Utilization %"=N`, or null when absent.
   - `gpuMedian(samples) → number | null`: the median of the finite numbers (lower middle for an even count); null when there are none.
   - `gpuContentionReason(median, maxBusy, when) → string | null`: when `median >= maxBusy`, `GPU ${median}% busy ${when} the run (>= ${maxBusy}%): another process is using the GPU`; otherwise null. A null median (no reading) is null: an unreadable counter never blocks the gate.
3. **`perf.mjs`** samples the GPU (`samples` readings `gapMs` apart; a failing `ioreg` reads as null):
   - **before** each run, right after the load check and before its context opens. It records `r.gpuBefore`; on contention it sets `r.unmeasurable`, logs, and breaks the loop, like the load check.
   - **after** each run, once its context is closed (so our own rendering has stopped), unless the run is already unmeasurable. It records `r.gpuAfter`; on contention it sets `r.unmeasurable` (the measured numbers stay in the report), logs, and breaks the loop.
   - The header comment and the final UNMEASURABLE line name GPU contention.

## Approaches

1. **Bracket each run with utilisation samples (chosen).** Pure, testable, one system call. It misses contention that starts and ends entirely inside one ~15-30 s run. Draw Things jobs run for minutes.
2. **Per-process GPU time from `ioreg -l -c AGXDeviceUserClient`.** This measures foreign GPU time inside the window exactly. But it parses an undocumented, verbose dump and must identify Chromium's GPU process. Brittle. Rejected.
3. **Draw Things clients on TCP 7860.** Specific to this host and this app, and blind to any other GPU user. Rejected.

## Rulings (mine)

- **Median of 5 samples over ~1.2 s.** A single desktop spike to 32%+ doesn't block; sustained contention does. If wrong: a brief contention burst slips through, or the threshold needs tuning. The value is in `PERF_BUDGET`.
- **Contention after a run invalidates that run.** Its numbers may already be contaminated. If wrong: a run that measured cleanly is thrown away, at the cost of a re-run.
- **An unreadable counter does not block** (no `ioreg`, or no key). Off macOS the GPU args don't apply anyway. If wrong: contention goes unseen on a host without `ioreg`, as it does today.
- **Abort, not wait for quiet.** This matches the load check. Waiting is a separate behaviour change.

## Edge cases

| Case | Expected |
|---|---|
| ioreg text with `"Device Utilization %"=23` | 23 |
| text without the key / empty | null |
| samples `[12, 90, 14, 13, 95]` | median 14, no contention |
| samples `[91, 95, 89, 30, 99]` | median 91, contention |
| samples `[null, 60, null]` | median 60 |
| samples all null / empty | null, no contention |
| even count `[10, 20, 60, 70]` | 20 (lower middle) |
| median exactly `maxBusy` | contention (`>=`, like `maxLoad`) |
| busy before a run | that run unmeasurable, loop stops, exit 2, report written |
| busy after a passing run | that run unmeasurable (numbers kept), exit 2 |
| run already unmeasurable (software GL) | no after-sample; existing reason kept |

## Live verification (idle host, load < 6)

- **Clean:** `npm run perf -- --maps 0 --runs desktop` exits 0. `report.json` shows `gpuBefore` and `gpuAfter` under 50.
- **Contention before:** a second Metal Chromium is running a full-screen heavy-shader page. The same command exits 2 with the "before" reason.
- **Contention during:** the stress page starts mid-sample. The command exits 2 with the "after" reason, and the run's fps fields are kept.
- **Base vs head:** base exits 1 (a false fail) or 0 under the same contention, where head exits 2.
