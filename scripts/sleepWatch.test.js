// @vitest-environment node
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { watchSleep, runAwake, SLEEP_TICK_MS, SLEEP_GAP_MS } from './sleepWatch.mjs';

describe('watchSleep', () => {
  let t;
  const now = () => t;
  // The timer fires once, `gap` ms of wall clock after the last time it was looked at.
  const tickAfter = gap => { t += gap; vi.advanceTimersByTime(SLEEP_TICK_MS); };

  beforeEach(() => { vi.useFakeTimers(); t = 1_000_000; });
  afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

  it('ticks every second with a 3 s limit', () => {
    expect([SLEEP_TICK_MS, SLEEP_GAP_MS]).toEqual([1000, 3000]);
  });

  it('counts nothing when every tick is on time', () => {
    const w = watchSleep({ now });
    tickAfter(1000);
    tickAfter(1000);
    expect(w.stop()).toBe(0);
  });

  it('ignores a gap just under the limit', () => {
    const w = watchSleep({ now });
    tickAfter(2999);
    expect(w.stop()).toBe(0);
  });

  it('counts the lost time of a gap at the limit', () => {
    const w = watchSleep({ now });
    tickAfter(3000);
    expect(w.stop()).toBe(2000);
  });

  it('adds up several sleeps', () => {
    const w = watchSleep({ now });
    tickAfter(10_000);
    tickAfter(1000);
    tickAfter(10_000);
    expect(w.stop()).toBe(18_000);
  });

  it('counts a sleep that ends at stop(), before the next tick', () => {
    const w = watchSleep({ now });
    tickAfter(1000);
    t += 10_000;
    expect(w.stop()).toBe(9000);
  });

  it('counts nothing for a clock set backwards', () => {
    const w = watchSleep({ now });
    tickAfter(-60_000);
    expect(w.stop()).toBe(0);
  });

  it('keeps time already counted when the clock steps backwards', () => {
    const w = watchSleep({ now });
    tickAfter(10_000);
    tickAfter(-60_000);
    expect(w.stop()).toBe(9000);
  });

  it('leaves no timer after stop()', () => {
    const w = watchSleep({ now });
    expect(vi.getTimerCount()).toBe(1);
    w.stop();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('does not keep the process alive', () => {
    const unref = vi.fn();
    vi.spyOn(globalThis, 'setInterval').mockReturnValue({ unref });
    watchSleep({ now });
    expect(unref).toHaveBeenCalled();
  });
});

describe('runAwake', () => {
  const failed = r => !r.pass;
  const pass = { pass: true, id: 'good' };
  const fail = { pass: false, id: 'bad' };

  // Each attempt takes the next outcome (a result, or an Error to throw) and the
  // sleep the watcher reports for it.
  function harness(...attempts) {
    let i = 0;
    const stops = [];
    const run = vi.fn(async () => {
      const [outcome] = attempts[i++];
      if (outcome instanceof Error) throw outcome;
      return outcome;
    });
    const watch = () => {
      const [, sleptMs] = attempts[stops.length];
      const stop = vi.fn(() => sleptMs);
      stops.push(stop);
      return { stop };
    };
    const log = vi.fn();
    const why = vi.fn(r => r.why ?? `bad ${r.id}`);
    const go = () => runAwake(run, { failed, describe: why, label: 'ipad flow', log, watch });
    return { run, log, stops, go };
  }

  it('reruns a failure that slept and keeps the passing second result', async () => {
    const h = harness([fail, 12_000], [pass, 0]);
    expect(await h.go()).toEqual({ ...pass, sleptMs: 0, attempts: 2, sleepNote: null, firstFailure: 'bad bad' });
    expect(h.log).toHaveBeenCalledTimes(1);
    expect(h.log.mock.calls[0][0]).toContain('ipad flow');
    expect(h.log.mock.calls[0][0]).toContain('12 s');
    expect(h.log.mock.calls[0][0]).toBe(
      'RERUN ipad flow: it failed and the Mac slept (or the harness was suspended) for 12 s. First failure: bad bad');
  });

  it('runs no more than twice and notes a second slept failure', async () => {
    const h = harness([fail, 12_000], [fail, 7000], [pass, 0]);
    const r = await h.go();
    expect(r).toMatchObject({ pass: false, sleptMs: 7000, attempts: 2 });
    expect(r.sleepNote).toContain('ipad flow');
    expect(r.sleepNote).toContain('7 s');
    expect(r.sleepNote).toContain('the Mac slept (or the harness was suspended)');
    expect(h.run).toHaveBeenCalledTimes(2);
  });

  it('adds no note when the second failure did not sleep', async () => {
    const h = harness([fail, 12_000], [fail, 0]);
    expect(await h.go()).toEqual({ ...fail, sleptMs: 0, attempts: 2, sleepNote: null, firstFailure: 'bad bad' });
  });

  it('keeps a pass that slept', async () => {
    const h = harness([pass, 12_000], [fail, 0]);
    expect(await h.go()).toEqual({ ...pass, sleptMs: 12_000, attempts: 1, sleepNote: null, firstFailure: null });
    expect(h.run).toHaveBeenCalledTimes(1);
    expect(h.log).not.toHaveBeenCalled();
  });

  it('does not rerun a failure that never slept', async () => {
    const h = harness([fail, 0], [pass, 0]);
    expect(await h.go()).toEqual({ ...fail, sleptMs: 0, attempts: 1, sleepNote: null, firstFailure: null });
    expect(h.run).toHaveBeenCalledTimes(1);
    expect(h.log).not.toHaveBeenCalled();
  });

  it('reruns a throw that slept', async () => {
    const h = harness([new Error('boom\n  at step 3'), 12_000], [pass, 0]);
    expect(await h.go()).toEqual({ ...pass, sleptMs: 0, attempts: 2, sleepNote: null, firstFailure: 'boom' });
    expect(h.log.mock.calls[0][0]).toMatch(/\. First failure: boom$/);
    expect(h.stops).toHaveLength(2);
    h.stops.forEach(stop => expect(stop).toHaveBeenCalledTimes(1));
  });

  it('rethrows a second slept throw with the note in its message and stack', async () => {
    const second = new Error('browser closed');
    const h = harness([new Error('boom'), 12_000], [second, 7000]);
    const err = await h.go().catch(e => e);
    expect(err).toBe(second);
    for (const text of [err.message, err.stack]) {
      expect(text).toContain('browser closed');
      expect(text).toContain('the Mac slept (or the harness was suspended) for 7 s');
    }
    expect(h.run).toHaveBeenCalledTimes(2);
  });

  it('rethrows a throw that never slept untouched', async () => {
    const boom = new Error('boom');
    const h = harness([boom, 0], [pass, 0]);
    await expect(h.go()).rejects.toBe(boom);
    expect(boom.message).toBe('boom');
    expect(h.run).toHaveBeenCalledTimes(1);
    expect(h.stops[0]).toHaveBeenCalledTimes(1);
  });

  it('keeps a multi-line reason on one line', async () => {
    const h = harness([{ ...fail, why: 'send wave:\nno enemies\r\n  after 5 s' }, 12_000], [pass, 0]);
    const reason = 'send wave: no enemies after 5 s';
    expect((await h.go()).firstFailure).toBe(reason);
    expect(h.log.mock.calls[0][0].endsWith(`First failure: ${reason}`)).toBe(true);
    expect(h.log.mock.calls[0][0]).not.toMatch(/[\r\n]/);
  });

  it('logs the first failure when the rerun then throws after a sleep', async () => {
    const h = harness([fail, 12_000], [new Error('browser closed'), 7000]);
    await expect(h.go()).rejects.toThrow(/browser closed\nSLEEP ipad flow/);
    expect(h.log.mock.calls[0][0]).toMatch(/First failure: bad bad$/);
  });

  it('returns a failing second result after a first throw', async () => {
    const h = harness([new Error('boom'), 12_000], [fail, 0]);
    expect(await h.go()).toEqual({ ...fail, sleptMs: 0, attempts: 2, sleepNote: null, firstFailure: 'boom' });
  });
});
