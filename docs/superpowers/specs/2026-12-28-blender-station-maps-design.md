# Blender station maps

Sixth batch of the approved art direction (approach A, 2026-12-26): maps 4 (Orbital Station) and 7 (Deep Space Corridor). They share one new theme because both are man-made decks.

## Why
The user asked for better walk paths and tower placements. Both roads were short wiggles through the middle of the board, drawn on top of the old painted art.

## What
- **Orbital Station:** the road spirals inward to a reactor core in the middle of the board, instead of running off the right edge. Two rows of pads each cover two lanes.
- **Deep Space Corridor:** tall S-bends with pads inside and between the bends, on a dark wrecked deck with hull breaches open to space and hive growth spreading from the burrow.
- Walkway plates, lit edges and direction arrows make the road readable. Road, pads, burrow and gate are painted into each backdrop.

## Balance (simulator, lives kept, wave timer on)
| Map | Before | After | Countdown | Reward |
|---|---|---|---|---|
| Orbital Station | 61% | 67% | 30 to 50 s | 0.40, unchanged |
| Deep Space Corridor | 27% | 40% | 49 to 59 s | 0.49 to 0.47 |

## Decisions
- Balance came from the layout and the countdown. Rewards could barely move: `mapsEconomy.test.js` ties them to the campaign's gold curve.
- The Corridor is very sensitive to the width of its bends: 91 px from middle to side keeps about 60% of lives, 99 px loses the map. It uses 94 px. Re-run the simulator after any change there.
- `deck=True` in a `SITES` entry switches `terrain.py` from landscape to deck. Maps 1-3 render as before.

## Not changed
Waves, starting gold, lives, pad counts, tier limits.

## Approaches considered
- Pads placed by a coverage search: no better than hand placement on Orbital Station (17-44%), and untidy.
- A separate script for decks: it would copy the road, pad, burrow and gate code.
- **One script with a deck mode, hand-placed rows of pads (picked)**.
