# Blender backdrops for the last three maps

Finishes the ten painted maps with the road shapes approved in `2026-12-28-distinct-roads-design.md`. Every map now has its own road (`docs/art-pilot/ten-roads.jpg`).

| Map | Road | Scene |
|---|---|---|
| 6 Titan's Reach | Lightning bolt, top left to bottom right | Amber desert with cold lakes, a dome base and a landing pad on an island |
| 9 Enemy Homeworld | Out of a mother hive in the middle, winding outward, leaving top left | Dark green hive ground, purple cliffs, glowing slime pools |
| 10 Last Light | Crosses itself, with towers round the crossing | Black rock, lava, ruined city blocks and one lit lighthouse |

Change from the sketch: Homeworld's road makes one more lap and leaves on the left. The sketched version could not be won.

## Balance (simulator, best strategy, lives kept, wave timer on)
| Map | Before | Now | Countdown |
|---|---|---|---|
| Titan's Reach | 73% | 80% | 27 to 46 s |
| Enemy Homeworld | 33% | 58% | 62 to 59 s |
| Last Light | 60% | 70% | 30 to 29 s |

Rewards, starting gold, waves and pad counts are unchanged. The countdowns pass the "no harder than waiting for a clear board" check for both strategies. Titan's Reach passes at every value from 44 to 56 s. Last Light is touchy: 28, 29 and 31 s pass, 30 s misses by one life, and 32 to 62 s all fail.

## Decisions
- `terrain.py` themes can have a `pool`: liquid in the low ground that keeps clear of road, pads and buildings, optionally glowing. Puddles too narrow to read as liquid are dropped.
- New site options: `nest` (a hive the road starts from, in place of the edge burrow), `growth`, `ruins`, `light`.
- No shipped map draws its own road any more. The code for that stays, because the map editor and the fallback use it; its tests now switch one map over to it.
- The old "two pads 33 px apart" tap test makes its own close pair, since no map has one now.

## Approaches considered
- Bridges at the Last Light crossing: fighters block by distance, so one on a bridge would also stop enemies below.
- A longer countdown on Last Light (63 to 68 s also passes): changes the pace of the final map for no gain.
- **Flat crossing, timer next to today's (picked)**.
