# 2026-12-29 — the Codex during a level (#127)

**Accomplished:** the Codex opened in a level behaves like Settings (#126): drawn over PAUSED, keys and HUD dead behind it, and closing it never resumes a level it did not pause. "Abandon level?" keeps the level paused when Space or Pause is pressed twice.

**Proved:** one browser script on the old and new builds, Chromium and WebKit. The old build failed 8 and 5 checks; the new one passes them all.

**Found:** PAUSED is also drawn across the "Abandon level?" question. Logged as #128.

**Also today:** #208 merged.

**Where we left off:** PR open. Next `[auto]` item is #128.
