# 2026-12-29 — mute during music fades (#122)

**Accomplished:** Music fades now move a 0-1 level that is multiplied by the current volume at each step, so a mute or slider change is no longer overwritten. Five new tests, each failing on the old code.

**Checked in a browser, old build against new:** after leaving a map with Exit and muting in Settings, the old tracks still reached 0.192 on the old build and stayed at 0 on the new one (3 runs each). Muting through the audio manager during a combat fade: 0.48 against 0.

**Decisions made:** the backlog item overstated the bug. Settings cannot be opened during a level, so only the fade after leaving a map was reachable. The missing control is logged as #126.

**Where we left off:** PR open. Next `[auto]` item is #123.
