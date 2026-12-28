# Ten distinct roads

After #198, maps 2, 5 and 8 were nearly the same three-lane S. Every map now gets its own road idea. The user approved the five shapes on 2026-12-28 (`docs/art-pilot/ten-roads.jpg`).

| Map | Road | Batch |
|---|---|---|
| 5 Asteroid Belt | A full loop around each of two asteroids, crossing itself twice | this one |
| 8 The Void Frontier | In from the right, round a hole, back out on an inner lap | this one |
| 6 Titan's Reach | A lightning bolt from top left to bottom right | next |
| 9 Enemy Homeworld | From a hive in the middle, winding outward | next |
| 10 Last Light | Crosses itself, with towers round the crossing | next |

## Balance (simulator, lives kept, wave timer on)
| Map | Before #198 | #198 | Now | Countdown |
|---|---|---|---|---|
| Asteroid Belt | 50% | 67% | 67% | 50 s, unchanged |
| The Void Frontier | not winnable | 42% | 67% | 62 s, unchanged |

## Decisions
- Crossings are flat, not bridges. Fighters block by distance, so one on a bridge would also stop enemies below it.
- Enemies now pick their facing from a point 32 px down the road and turn only if at least 26 px of that is sideways. Before, they used the next path sample; on a tight loop samples are 6-7 px apart, under the 8 px deadzone, so enemies walked the loop backwards.
- `terrain.py` puts the burrow and gate on whichever side the road uses, and a site can have a `hole`.
- `paintedBackdrop.test.js` skips a road edge that lies on another stretch of the same road.

## Approaches considered
- Islands joined by bridges for map 5: roads that swing to alternate sides turn into the wave of map 7.
- Closer path samples or a smaller deadzone for facing: brings back sprite flicker at tight bends.
- **New shape per map plus distance-based facing (picked)**.
