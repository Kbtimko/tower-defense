// Gets the boot load off a bad connection. The browser sends every download over one
// shared connection, and when that one loses packets it can crawl at a few KB/s for
// minutes while a new connection from the same phone runs at full speed. A plain retry
// goes back onto the bad one, so slow loads are retried over a separate connection.

// A healthy boot is done in 2-3 s.
export const PROBE_AFTER_MS = 4000;

// How long a copy may take before it stops being the only hope for its file.
export const COPY_STALL_MS = 15000;

// How long the old connection is watched after a copy has beaten it. The copy itself takes
// a tenth of a second, and a sound connection can be silent for that long.
export const COMPARE_MS = 1000;

// How many times faster than the whole old connection the copy must have been. On a
// network that is slow everywhere it is no faster; a bad connection delivers next to nothing.
const CLEARLY_FASTER = 2;

// Bytes per ms (so KB/s) below which the old connection is bad whatever the copy did: a
// small copy over a long link spends most of its time connecting, and looks slow too.
const BARELY_MOVING = 30;

// `omit` puts the request in the browser's cookie-less connection pool, which is what
// makes it a different connection. `no-store` keeps the HTTP cache from holding it back
// until the stuck request for the same URL finishes.
const NEW_CONNECTION = { credentials: 'omit', cache: 'no-store' };

/**
 * Watches one Phaser loader until it completes. When the load runs long, one file is also
 * fetched over a new connection. The rest moves over only if that copy arrives first AND
 * the new connection is clearly faster, so a network that is slow everywhere costs one
 * extra file at a time, not double.
 * Running downloads are raced, never dropped: whichever copy lands first is used.
 * Returns a function that ends the watch, for a scene that is left mid-load.
 */
export function rescueSlowLoad(loader, { fetch = globalThis.fetch?.bind(globalThis) } = {}) {
  if (!fetch) return;
  let moved = false;
  let probe = null; // { file, abort, startedAt }
  let comparing;

  const running = file => !!loader.inflight?.contains(file);

  // bytesLoaded is -1 until a file's first progress event.
  const received = files => [...files].reduce((sum, f) => sum + Math.max(0, f.bytesLoaded || 0), 0);

  // Resolves to the bytes when this copy was the one used, else null.
  async function fetchCopy(file, signal) {
    const res = await fetch(file.src || file.url, { ...NEW_CONNECTION, signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const response = await res.blob();
    if (!running(file)) return null;
    file.resetXHR(); // first, so the abort is not reported as a failed file
    file.xhrLoader?.abort();
    file.onBase64Load({ response }); // Phaser's entry point for bytes that did not come from its XHR
    return response;
  }

  function moveAll() {
    moved = true;
    clearInterval(timer);
    loader.inflight.each(file => { fetchCopy(file).catch(() => {}); }); // its XHR is still running
    loader.list.each(file => {
      const load = file.load;
      file.load = () => {
        // Nothing else is fetching this file, so a new connection that fails or hangs
        // must hand it back. Once: the copy may still fail after the timer has.
        let handedBack = false;
        const handBack = () => {
          clearTimeout(stall);
          if (handedBack || !running(file)) return;
          handedBack = true;
          load.call(file);
        };
        const stall = setTimeout(handBack, COPY_STALL_MS);
        fetchCopy(file).then(() => clearTimeout(stall), handBack);
      };
    });
  }

  function check() {
    if (!loader.inflight) { clearInterval(timer); return; } // game destroyed mid-load
    if (probe && running(probe.file) && Date.now() - probe.startedAt < COPY_STALL_MS) return;
    probe?.abort.abort();
    // The last started: usually a small sprite, not a 400 KB backdrop.
    const { entries } = loader.inflight;
    const file = entries[entries.length - 1];
    if (!file) { probe = null; return; }
    const files = new Set(entries);
    const before = received(files);
    const mine = probe = { file, abort: new AbortController(), startedAt: Date.now() };
    fetchCopy(file, mine.abort.signal)
      .then(copy => {
        if (!copy || moved) return;
        const copyRate = copy.size / (Date.now() - mine.startedAt);
        clearTimeout(comparing);
        comparing = setTimeout(() => {
          if (!loader.inflight) return;
          loader.inflight.each(f => { files.add(f); }); // started since
          const oldRate = (received(files) - before) / (Date.now() - mine.startedAt);
          if (oldRate < BARELY_MOVING || copyRate > CLEARLY_FASTER * oldRate) moveAll();
        }, COMPARE_MS);
      })
      .catch(() => {})
      .finally(() => { if (probe === mine) probe = null; });
  }

  const timer = setInterval(check, PROBE_AFTER_MS);
  const stop = () => {
    clearInterval(timer);
    clearTimeout(comparing);
    probe?.abort.abort();
  };
  loader.once('complete', stop);
  return stop;
}
