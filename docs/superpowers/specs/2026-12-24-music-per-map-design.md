# Load music per map (#117)

Approved under the `[auto]` tier. Backlog text: "All 46 sounds decode to about 235 MB of memory at 48 kHz, heavy for a phone; load a map's tracks when it opens."

## What exists (checked 2026-12-24)
- `AudioScene` loads all 23 effects and all 23 music tracks behind the menu, four at a time. Decoded audio is mono 32-bit float, 192 KB per second at 48 kHz. The 23 tracks last about 20 minutes, so nearly all of the 235 MB is music.
- The browser downloads about 5.4 MB of OGG music (9 MB of MP3 where OGG is not supported), whichever maps are played.
- `AudioManager` already copes with a track that has not arrived: `_wanted` starts it when the cache receives it.
- `stop()` never destroys a music sound. Each map entry leaves two more sound objects in `game.sound.sounds`, each holding its decoded track. **Loading less is not enough: nothing would ever be freed.**

## Design
- **At boot:** effects and `menu`, as now, through `AudioScene`.
- **When `playMusic(mapId)` runs:** ask for that map's ambient and combat tracks, plus its boss track on the maps that have one, through the same `AudioScene` loader. Each layer starts when its track arrives, as today.
- **What is kept:** `menu`, and the current map's tracks. When another map or the menu takes over, the old map's tracks leave the audio cache once no sound is using them, that is, after the 500 ms fade.
- **Music sounds are destroyed** when they stop or finish fading.
- Which map has which boss track moves from a condition in `GameScene` to one table in `src/data/`, used by both.

Re-entering a map downloads from the browser's own cache, then decodes again.

## Approaches
1. **Load on map open, free on leaving (chosen).** Memory is bounded by one map.
2. Load on map open, never free: a session through all ten maps ends where it is today.
3. Stream through HTML5 audio: little memory, but looping gaps and iOS playback limits.

## Non-goals
Preloading the selected map from the menu, skipping downloads when muted, changing effects, re-encoding tracks, changing fades or volumes.

## Edge cases
- **Retry or restart of the same map:** the old sounds are still fading while the new ones start. The tracks must not be removed or downloaded again.
- **Leaving before a track arrives:** it does not play, and it leaves the cache on arrival.
- **Leaving and re-entering while it is still downloading:** one download, and it plays.
- **A boss spawns before its track has arrived:** the boss layer starts on arrival, as today.
- **A download fails:** the game carries on without that track, and the next entry tries again.
- **One decode never answers** (the iOS fault behind #178): other tracks requested later still load and play.
- **A map opens before `AudioScene` has started** (deep links in the debug build): its tracks load once the loader exists.
- **Volume and mute** still reach every playing track, and `game.sound.sounds` stops growing.

## Done when
In a production build: at the menu only effects and `menu` are in the audio cache; in a map, that map's tracks are added and play; after visiting several maps and returning, the cache and the sound list are back at the menu's size. Decoded memory, summed from the real audio buffers, is reported before and after.
