// A sleeping Mac stops the page while the harness's timeouts keep counting, so a
// correct game fails (#123). A late tick on the wall clock is how that shows.
export const SLEEP_TICK_MS = 1000;
export const SLEEP_GAP_MS = 3000;

export function watchSleep({ now = Date.now } = {}) {
  let last = now();
  let sleptMs = 0;
  const tick = () => {
    const t = now();
    const gap = t - last;
    // Only ever adds, so a clock stepped backwards cannot undo counted time.
    if (gap >= SLEEP_GAP_MS) sleptMs += gap - SLEEP_TICK_MS;
    last = t;
  };
  const timer = setInterval(tick, SLEEP_TICK_MS);
  timer.unref();
  return {
    stop() {
      clearInterval(timer);
      // The run can end right after a wake, before the next tick.
      tick();
      return sleptMs;
    },
  };
}

// Runs a device check, and once more if it failed and was suspended on the way.
export async function runAwake(run, { failed, describe, label, log = console.log, watch = watchSleep }) {
  const slept = ms => `the Mac slept (or the harness was suspended) for ${Math.round(ms / 1000)} s`;
  // The rerun deletes the first attempt's screenshots, so this is all that is left of it.
  let firstFailure = null;
  for (let attempts = 1; ; attempts++) {
    const watcher = watch();
    let result, error, threw = false, sleptMs;
    try {
      result = await run();
    } catch (err) {
      threw = true;
      error = err;
    } finally {
      sleptMs = watcher.stop();
    }
    const suspect = sleptMs > 0 && (threw || failed(result));
    if (suspect && attempts === 1) {
      const reason = threw ? String(error?.message ?? error).split('\n')[0] : describe(result);
      firstFailure = reason.replace(/\s*[\r\n]+\s*/g, ' ');
      log(`RERUN ${label}: it failed and ${slept(sleptMs)}. First failure: ${firstFailure}`);
      continue;
    }
    const sleepNote = suspect ? `SLEEP ${label}: ${slept(sleptMs)}, on the rerun too, so this failure may not be the game's` : null;
    if (threw) {
      if (sleepNote) {
        // The stack holds its own copy of the message, and it is what gets printed.
        const { stack } = error;
        error.message += `\n${sleepNote}`;
        error.stack = `${stack}\n${sleepNote}`;
      }
      throw error;
    }
    return { ...result, sleptMs, attempts, sleepNote, firstFailure };
  }
}
