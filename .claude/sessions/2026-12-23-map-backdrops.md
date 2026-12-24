# 2026-12-23 — backdrops load when a map opens (#120)

**Accomplished:**
- Boot loads no map backdrops. Opening a map loads its own behind the usual bar, under the slow-load rescue.
- Found and fixed a false alarm in the rescue (#119, live): on a network slow everywhere it could switch connections and fetch about 3 MB twice.

**Decisions made:**
- **The wait is capped at 10 s.** The game used to work offline once the menu was up. Waiting without a limit for a picture would have locked those players out. After one give-up the same map does not wait again that session.
- **A late picture sits at depth -1.** It is added after the level, so at depth 0 it would cover anything that never set a depth.
- **Leaving a level drops its request.** Phaser keeps it running, and the next level reuses the same loader.

**Lessons:**
- The saving first measured as 4 s where the arithmetic said about 14. Chasing that gap exposed the rescue's false alarm.
- The bad-network simulator sent no `content-length`, and Phaser counts a file's bytes only when it has one. The first "5 of 5" result was luck. The live site does send it.

**Where we left off:** PR open. Next for slow phones: #121, #117.
