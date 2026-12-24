# 2026-12-23 — slow downloads hold the boot (#119)

**Accomplished:**
- **Traced it on the live site.** First read as frozen downloads; in fact bytes kept trickling over the one shared HTTP/2 connection. In 4 slow loads out of 4, the same file crawled on that connection and arrived in 0.3-4 s on a new one.
- **`slowLoadRescue`:** after 4 s, one file is tried over a separate connection. If that copy wins, the rest follows. Note under the bar after 6 s.
- **Measured against a local TLS/h2 server that spoils one connection:** old build stuck at 30 s, new build at the title in under 6 s. Network slow everywhere: same time as before, 62 KB extra.

**Decisions made:**
- **Race, never drop.** A running download is only cancelled once its copy has landed, so a wrong guess costs bandwidth, not progress.
- **No plain timeout and retry.** It would go back onto the bad connection and throw away what had arrived.
- **Audio is not covered.** The menu does not wait for it (#178).

**Where we left off:** PR open into `main`. Next for slow phones: #120.
