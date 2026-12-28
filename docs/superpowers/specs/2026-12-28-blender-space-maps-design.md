# Blender open-space maps

Seventh batch of the approved art direction (approach A, 2026-12-26): maps 5 (Asteroid Belt) and 8 (The Void Frontier). They share a new theme: land adrift in space.

## What
- **Asteroid Belt:** one big Z across a mined asteroid, with drill rigs, ore and loose boulders.
- **The Void Frontier:** a three-lane climb over dark crystal rock with a purple nebula behind it.
- The land follows the road, pads and buildings, then drops off a cliff into a starfield.

## Balance (simulator, lives kept, wave timer on)
| Map | Before | After | Countdown | Reward |
|---|---|---|---|---|
| Asteroid Belt | 50% | 67% | 34 to 50 s | 0.47, unchanged |
| The Void Frontier | not winnable (1.05x damage needed) | 42% | 46 to 62 s | 0.44, unchanged |

## Decisions
- A theme with a `void` entry switches `terrain.py` to floating land. The other maps render as before.
- Pads work best about 95 px from each lane. At 110 px or more both maps were unwinnable.
- These two maps were the last ones holding the simulator's original numbers. Their old layouts now live in `src/sim/__fixtures__/preRefactorMaps.json`, so redrawing maps can no longer weaken that check. Never re-record it.
- `autosendMatch.test.js` now covers maps 3, 4, 6 and 7 (ids), not only 3. It caught a bad Void Frontier setting during this work.

## Not changed
Waves, starting gold, lives, pad counts, tier limits.

## Approaches considered
- Separate rock islands joined by bridges: closer to the old art, but pads and road need continuous ground.
- Lower Asteroid Belt's reward to make it harder: breaks the campaign gold curve against map 6.
- **One floating landmass, tuned with lane spacing, pads and countdown (picked)**.
