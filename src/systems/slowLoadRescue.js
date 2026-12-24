// Gets the boot load off a bad connection. The browser sends every download over one
// shared connection, and when that one loses packets it can crawl at a few KB/s for
// minutes while a new connection from the same phone runs at full speed. A plain retry
// goes back onto the bad one, so slow loads are retried over a separate connection.

// A healthy boot is done in 2-3 s.
export const PROBE_AFTER_MS = 4000;

// How long a copy may take before it stops being the only hope for its file.
export const COPY_STALL_MS = 15000;

// `omit` puts the request in the browser's cookie-less connection pool, which is what
// makes it a different connection. `no-store` keeps the HTTP cache from holding it back
// until the stuck request for the same URL finishes.
const NEW_CONNECTION = { credentials: 'omit', cache: 'no-store' };

/**
 * Watches one Phaser loader until it completes. When the load runs long, one file is also
 * fetched over a new connection. Only if that copy arrives first does the rest move over,
 * so a network that is slow everywhere costs one extra file at a time, not double.
 * Running downloads are raced, never dropped: whichever copy lands first is used.
 * Returns a function that ends the watch, for a scene that is left mid-load.
 */
export function rescueSlowLoad(loader, { fetch = globalThis.fetch?.bind(globalThis) } = {}) {
  if (!fetch) return;
  let moved = false;
  let probe = null; // { file, abort, startedAt }

  const running = file => !!loader.inflight?.contains(file);

  // Resolves true when this copy was the one used.
  async function fetchCopy(file, signal) {
    const res = await fetch(file.src || file.url, { ...NEW_CONNECTION, signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const response = await res.blob();
    if (!running(file)) return false;
    file.resetXHR(); // first, so the abort is not reported as a failed file
    file.xhrLoader?.abort();
    file.onBase64Load({ response }); // Phaser's entry point for bytes that did not come from its XHR
    return true;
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
    const mine = probe = { file, abort: new AbortController(), startedAt: Date.now() };
    fetchCopy(file, mine.abort.signal)
      .then(won => { if (won && !moved) moveAll(); })
      .catch(() => {})
      .finally(() => { if (probe === mine) probe = null; });
  }

  const timer = setInterval(check, PROBE_AFTER_MS);
  const stop = () => {
    clearInterval(timer);
    probe?.abort.abort();
  };
  loader.once('complete', stop);
  return stop;
}
