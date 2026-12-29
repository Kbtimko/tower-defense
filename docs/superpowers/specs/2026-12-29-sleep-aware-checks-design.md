# Device checks that notice the Mac sleeping (#123)

Status: approved under the `[auto]` tag, 2026-12-29

## Why
On 2026-12-24 all 15 failed device flows had been interrupted by the Mac
sleeping. Time stops for the page and carries on for the timeouts, so a correct
game fails. The cause was found only by reading `pmset -g log` by hand, after
blaming host load and the code. `caffeinate -i` does not stop a sleep on
battery with the lid closed.

## What it does
- While a device's `--flow` or `--screens` run is going, the harness ticks once
  a second. A gap of 3 s or more between ticks on the wall clock means the
  process was suspended. The gaps' lost time adds up to `sleptMs`.
- A run that **failed** and was suspended is run once more, from the start.
  The harness says so when it happens, with the first failure's reason, because
  the rerun deletes its screenshots.
- The second result is final. If it also failed and was suspended, the failure
  carries a note saying so, printed after the summary, where it will be read.
- A run that failed without a suspension fails as today: no rerun, no note.
- A run that passed is kept, suspended or not.
- `report.json` gets `sleptMs`, `attempts` and `firstFailure` for every flow and screens result.

## Approaches
1. **Heartbeat in the harness (picked).** Works for lid sleep, dark wakes and
   any OS, gives the time lost, and can be tested by suspending the process.
   A host stalled for 3 s looks the same; the cost is one extra run.
2. `sysctl kern.waketime`. Exact, but macOS only, holds only the last wake, and
   can be tested only by putting the Mac to sleep.
3. `pmset -g log`. Slow to read and its text format is not a contract.

## Not included
- Preventing sleep, or loosening any timeout.
- Plain captures and `npm run perf`: neither is a pass/fail device check.
- More than one rerun: a Mac that keeps sleeping needs its lid opened.

## Edge cases
Failed + slept then passes; failed twice, slept twice; failed twice, slept only
the first time (no note: the second failure is real); passed + slept; failed, no
sleep; the run throws instead of returning a result; several short sleeps add
up; a sleep that ends as the run ends, before the next tick; a gap just under and
at the limit; a clock set backwards (never negative); the timer must not keep
the process alive.
