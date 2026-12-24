# Load a map's backdrop when the map opens (#120)

**Why:** the menu waits for about 9 MB of art. 4.2 MB of that is ten map backdrops, and a player opens one map at a time. On a phone network that is slow everywhere, nothing else shortens the wait.

## Behaviour
- Boot loads no map backdrops.
- Opening a map whose backdrop is not loaded yet shows the normal loading bar, then the level. The slow-load rescue covers this load. The bar follows the bytes, because there is only one file.
- A backdrop already loaded this session (retry, replay) opens at once, with no bar.
- **A picture never keeps a player out of a level.** After `MAP_OPEN_WAIT_MS` (10 s) the level opens on the map's solid colour. Offline or on a 404 it opens as soon as the request fails. Before this change the whole game worked offline once the menu was up, and it still must.
- A level that opened without its backdrop asks for it again in the background and shows it, graded, when it lands. Leaving the level drops the listener with the scene's loader.
- The dev map editor loads its backdrop the same way.

## Approaches
1. **Wait with a limit, then fill in late (chosen).** Looks right on a normal network, and cannot trap anyone.
2. Open at once and always pop the picture in. Simplest, but every first open shows a flat colour first.
3. Keep loading all ten behind the menu, like the sounds. No wait on open, but a phone still downloads 4.2 MB, and it competes with the map being opened.

## Edge cases
cached; first open; 404; offline; hangs past the limit; lands just before the limit (timer cleared); rescue copy arriving after giving up (ignored, the file is no longer in flight); lands late while paused or on the results screen; level left before it lands; Canvas renderer or grade off (`_applyGrade` already guards); no canvas to measure (full-size variant).

## Not in scope
Music per map (#117), prefetching the selected map, unloading backdrops.
