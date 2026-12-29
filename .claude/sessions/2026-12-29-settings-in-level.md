# 2026-12-29 — Settings during a level (#126)

**Accomplished:** A Settings button in the level's right rail opens the existing panel and pauses the game. Closing it resumes only if the game was running before and the player had not paused.

**Decisions made:** Keith picked option B (a Settings button) from three mock-ups. The save export and import tools stay on the world map. No mute key or one-tap mute.

**Found by review, fixed here:** a pinned inspector card covered the panel; Space, Enter and Tab could reach the level's buttons behind it; holding Escape closed the panel and then cancelled an armed tower.

**Checked in a browser:** desktop Chromium and iPhone WebKit, every case in the spec, including muting while a music fade is running. The held-Escape check fails on the build before its fix.

**Where we left off:** PR open. The Codex has the same faults, logged as #127. Next `[auto]` item is #123.
