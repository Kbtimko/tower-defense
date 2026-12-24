// Phaser's own set, so a method the rescue relies on cannot be faked into existence.
import PhaserSet from 'phaser/src/structs/Set.js';
import { rescueSlowLoad, PROBE_AFTER_MS, COMPARE_MS, COPY_STALL_MS } from './slowLoadRescue.js';

// Mirrors the parts of Phaser's LoaderPlugin/File the rescue touches.
function fakeLoader(inflight = [], pending = []) {
  const handlers = {};
  const loader = {
    inflight: new PhaserSet([...inflight]),
    list: new PhaserSet([...pending]),
    done: [],
    once: (ev, fn) => { handlers[ev] = fn; },
    fire: ev => handlers[ev]?.(),
  };
  for (const f of [...inflight, ...pending]) f.loader = loader;
  return loader;
}
function fakeFile(key, { started = true } = {}) {
  const xhr = { abort: vi.fn() };
  return {
    key, url: `assets/${key}.png`, src: started ? `assets/${key}.png` : '',
    xhrLoader: started ? xhr : null, xhr,
    load: vi.fn(),
    resetXHR: vi.fn(),
    onBase64Load(res) {
      this.got = res.response;
      this.loader.inflight.delete(this);
    },
  };
}
const land = (loader, file) => loader.inflight.delete(file);

// Each request stays open until the test answers it.
function fakeFetch() {
  const calls = [];
  const fetch = vi.fn((url, opts) => new Promise((resolve, reject) => {
    calls.push({
      url, opts,
      ok: (blob = `blob:${url}`) => resolve({ ok: true, blob: async () => blob }),
      status: () => resolve({ ok: false, blob: async () => 'login page' }),
      fail: () => reject(new Error('offline')),
    });
  }));
  return { fetch, calls };
}
const flush = () => vi.advanceTimersByTimeAsync(0);
const compared = () => vi.advanceTimersByTimeAsync(COMPARE_MS);

describe('rescueSlowLoad', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('leaves a load that finishes in good time alone', async () => {
    const { fetch } = fakeFetch();
    const loader = fakeLoader([fakeFile('a')]);
    rescueSlowLoad(loader, { fetch });
    await vi.advanceTimersByTimeAsync(PROBE_AFTER_MS - 1);
    expect(fetch).not.toHaveBeenCalled();
    loader.fire('complete');
    await vi.advanceTimersByTimeAsync(PROBE_AFTER_MS * 5);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('tries ONE file on a separate connection when the load runs long', async () => {
    const { fetch, calls } = fakeFetch();
    const loader = fakeLoader([fakeFile('a'), fakeFile('b')]);
    rescueSlowLoad(loader, { fetch });
    await vi.advanceTimersByTimeAsync(PROBE_AFTER_MS * 3);
    expect(calls).toHaveLength(1);
    // omit = the browser's cookie-less connection pool; no-store = do not queue behind
    // the stuck request for the same URL in the HTTP cache.
    expect(calls[0].opts).toMatchObject({ credentials: 'omit', cache: 'no-store' });
  });

  it('moves everything over once that file wins, dropping no download that is still running', async () => {
    const { fetch, calls } = fakeFetch();
    const [a, b, c] = [fakeFile('a'), fakeFile('b'), fakeFile('c', { started: false })];
    const loader = fakeLoader([a, b], [c]);
    const cLoad = c.load;
    rescueSlowLoad(loader, { fetch });
    await vi.advanceTimersByTimeAsync(PROBE_AFTER_MS);
    const probed = calls[0].url === a.url ? a : b;
    const other = probed === a ? b : a;
    calls[0].ok(); await compared();
    expect(probed.got).toBe(`blob:${probed.url}`);
    expect(probed.xhr.abort).toHaveBeenCalledTimes(1);
    expect(probed.resetXHR.mock.invocationCallOrder[0]).toBeLessThan(probed.xhr.abort.mock.invocationCallOrder[0]);
    expect(calls.map(x => x.url)).toEqual([probed.url, other.url]);
    expect(other.xhr.abort).not.toHaveBeenCalled();
    // The queued file starts on the new connection when Phaser reaches it.
    loader.list.delete(c); loader.inflight.set(c); c.load();
    expect(calls[2].url).toBe(c.url);
    expect(cLoad).not.toHaveBeenCalled();
    calls[2].ok(); await flush();
    expect(c.got).toBe(`blob:${c.url}`);
  });

  it('does not move when the original download wins: the whole network is slow, not one connection', async () => {
    const { fetch, calls } = fakeFetch();
    const [a, b] = [fakeFile('a'), fakeFile('b')];
    const loader = fakeLoader([a, b]);
    rescueSlowLoad(loader, { fetch });
    await vi.advanceTimersByTimeAsync(PROBE_AFTER_MS);
    const probed = calls[0].url === a.url ? a : b;
    land(loader, probed);
    calls[0].ok(); await flush();
    expect(probed.got).toBeUndefined();
    expect(calls).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(PROBE_AFTER_MS);
    expect(calls).toHaveLength(2); // still slow, so it tries again
  });

  it('cancels a probe whose original already landed, so the next one can start', async () => {
    const { fetch, calls } = fakeFetch();
    const [a, b] = [fakeFile('a'), fakeFile('b')];
    const loader = fakeLoader([a, b]);
    rescueSlowLoad(loader, { fetch });
    await vi.advanceTimersByTimeAsync(PROBE_AFTER_MS);
    land(loader, calls[0].url === a.url ? a : b);
    await vi.advanceTimersByTimeAsync(PROBE_AFTER_MS);
    expect(calls[0].opts.signal.aborted).toBe(true);
    expect(calls).toHaveLength(2);
  });

  it.each(['status', 'fail'])('ignores a probe that comes back bad (%s) and tries again', async how => {
    const { fetch, calls } = fakeFetch();
    const a = fakeFile('a');
    const loader = fakeLoader([a]);
    rescueSlowLoad(loader, { fetch });
    await vi.advanceTimersByTimeAsync(PROBE_AFTER_MS);
    calls[0][how](); await flush();
    expect(a.got).toBeUndefined();
    expect(a.xhr.abort).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(PROBE_AFTER_MS);
    expect(calls).toHaveLength(2);
  });

  it('gives a queued file its normal download back if the new connection fails it', async () => {
    const { fetch, calls } = fakeFetch();
    const [a, c] = [fakeFile('a'), fakeFile('c', { started: false })];
    const loader = fakeLoader([a], [c]);
    const cLoad = c.load;
    rescueSlowLoad(loader, { fetch });
    await vi.advanceTimersByTimeAsync(PROBE_AFTER_MS);
    calls[0].ok(); await compared();
    loader.list.delete(c); loader.inflight.set(c); c.load();
    calls[1].fail(); await flush();
    expect(cLoad).toHaveBeenCalledTimes(1);
  });

  it('starts the normal download too when the new connection leaves a queued file hanging', async () => {
    const { fetch, calls } = fakeFetch();
    const [a, c] = [fakeFile('a'), fakeFile('c', { started: false })];
    const loader = fakeLoader([a], [c]);
    const cLoad = c.load;
    rescueSlowLoad(loader, { fetch });
    await vi.advanceTimersByTimeAsync(PROBE_AFTER_MS);
    calls[0].ok(); await compared();
    loader.list.delete(c); loader.inflight.set(c); c.load();
    await vi.advanceTimersByTimeAsync(COPY_STALL_MS - 1);
    expect(cLoad).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(cLoad).toHaveBeenCalledTimes(1);
    calls[1].fail(); await flush(); // failing later must not start it a second time
    expect(cLoad).toHaveBeenCalledTimes(1);
  });

  it('leaves a queued file that arrived in time alone', async () => {
    const { fetch, calls } = fakeFetch();
    const [a, c] = [fakeFile('a'), fakeFile('c', { started: false })];
    const loader = fakeLoader([a], [c]);
    const cLoad = c.load;
    rescueSlowLoad(loader, { fetch });
    await vi.advanceTimersByTimeAsync(PROBE_AFTER_MS);
    calls[0].ok(); await compared();
    loader.list.delete(c); loader.inflight.set(c); c.load();
    calls[1].ok(); await flush();
    await vi.advanceTimersByTimeAsync(COPY_STALL_MS * 2);
    expect(cLoad).not.toHaveBeenCalled();
  });

  it('gives up on a probe that hangs, so it cannot block the next one', async () => {
    const { fetch, calls } = fakeFetch();
    const loader = fakeLoader([fakeFile('a')]);
    rescueSlowLoad(loader, { fetch });
    await vi.advanceTimersByTimeAsync(PROBE_AFTER_MS + COPY_STALL_MS - 1);
    expect(calls).toHaveLength(1);
    expect(calls[0].opts.signal.aborted).toBe(false);
    await vi.advanceTimersByTimeAsync(PROBE_AFTER_MS + 1);
    expect(calls[0].opts.signal.aborted).toBe(true);
    expect(calls).toHaveLength(2);
  });

  it('does nothing after the game is destroyed mid-load', async () => {
    const { fetch, calls } = fakeFetch();
    const a = fakeFile('a');
    const loader = fakeLoader([a]);
    rescueSlowLoad(loader, { fetch });
    await vi.advanceTimersByTimeAsync(PROBE_AFTER_MS);
    loader.inflight = null; loader.list = null;
    calls[0].ok(); await flush();
    await vi.advanceTimersByTimeAsync(PROBE_AFTER_MS * 2);
    expect(a.got).toBeUndefined();
    expect(calls).toHaveLength(1);
  });

  // A lone file on a new connection beats one that shares the old connection with 31
  // others, even when the whole network is slow. Moving then downloads those twice.
  describe('when the copy wins but the old connection still delivers', () => {
    const COPY_MS = 100;
    // The copy brings 8000 bytes in 100 ms: 80 per ms. Twice the old connection's speed
    // when that delivers 40 per ms, which over the whole comparison is:
    const HALF_AS_FAST = 40 * (COPY_MS + COMPARE_MS);

    async function probeWins(deliver, copyBytes = 8000) {
      const { fetch, calls } = fakeFetch();
      const [a, b] = [fakeFile('a'), fakeFile('b')];
      a.bytesLoaded = 5000; // before the probe: must not count
      b.bytesLoaded = -1;   // Phaser's value until the first progress event
      const loader = fakeLoader([a, b]);
      const stop = rescueSlowLoad(loader, { fetch });
      await vi.advanceTimersByTimeAsync(PROBE_AFTER_MS + COPY_MS);
      calls[0].ok({ size: copyBytes }); await flush();
      expect(b.got).toEqual({ size: copyBytes });
      deliver({ a, loader, stop }); // only after the copy landed: silent until then
      await compared();
      return calls.map(c => c.url);
    }

    it('keeps the rest on it, and looks again later', async () => {
      expect(await probeWins(({ a }) => { a.bytesLoaded += HALF_AS_FAST; })).toEqual(['assets/b.png']);
    });

    it('moves the rest when the copy was clearly faster', async () => {
      expect(await probeWins(({ a }) => { a.bytesLoaded += HALF_AS_FAST - 1; })).toEqual(['assets/b.png', 'assets/a.png']);
    });

    // Setting up a connection over a slow link can make even a good copy look slow.
    it('moves off a barely moving connection however slow the copy was', async () => {
      const perMs = n => ({ a }) => { a.bytesLoaded += n * (COPY_MS + COMPARE_MS); };
      expect(await probeWins(perMs(29), 1000)).toEqual(['assets/b.png', 'assets/a.png']);
      expect(await probeWins(perMs(30), 1000)).toEqual(['assets/b.png']);
    });

    it('counts a file that finished meanwhile', async () => {
      expect(await probeWins(({ a, loader }) => {
        a.bytesLoaded += HALF_AS_FAST; land(loader, a);
        loader.inflight.set(fakeFile('c'));
      })).toEqual(['assets/b.png']);
    });

    it('counts a file that started meanwhile', async () => {
      expect(await probeWins(({ loader }) => {
        const c = fakeFile('c'); c.bytesLoaded = HALF_AS_FAST;
        loader.inflight.set(c);
      })).toEqual(['assets/b.png']);
    });

    it('does nothing if the game is destroyed meanwhile', async () => {
      expect(await probeWins(({ loader }) => { loader.inflight = null; })).toEqual(['assets/b.png']);
    });

    it('does not move anything once the load is over', async () => {
      expect(await probeWins(({ loader }) => loader.fire('complete'))).toEqual(['assets/b.png']);
    });
  });

  // A scene that shuts down mid-load never fires 'complete', and its loader is reused.
  it('stops when told to: no more probes, and the running one is aborted', async () => {
    const { fetch, calls } = fakeFetch();
    const stop = rescueSlowLoad(fakeLoader([fakeFile('a')]), { fetch });
    await vi.advanceTimersByTimeAsync(PROBE_AFTER_MS);
    stop();
    expect(calls[0].opts.signal.aborted).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('is a no-op without fetch', async () => {
    const loader = fakeLoader([fakeFile('a')]);
    expect(() => rescueSlowLoad(loader, { fetch: undefined })).not.toThrow();
    await vi.advanceTimersByTimeAsync(PROBE_AFTER_MS * 2);
  });
});
