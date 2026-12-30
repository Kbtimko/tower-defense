# The final boss: Veth Overmind (#102)

**Why.** Map 10 ended on the titans met since map 6. The last wave needs its own enemy, with phases and a story beat. Design approved by the owner on 2026-12-28, including losing the map if she reaches the gate.

## The fight

She comes in the last wave of Last Light, in place of four of its six titans.

| Phase | Health | What changes |
|---|---|---|
| Summon | 100-65% | Armour 20. Every 9 s she stands still for 1 s and hatches drones and skitters. |
| Armour break | 65-30% | Shell shatters, 2.5 s stun, armour 0, all damage x1.25. Rael calls it out. |
| Enrage | 30-0% | Red, 1.8x speed, no more hatching. |

- At the gate she takes every life. A hero or soldiers can hold her, but only once she is clear of the portal (`heldFrom`).
- Her brood pays no gold, so stalling her earns nothing.
- A named bar across the top shows her health and marks the phase changes; she has no small bar.
- The win waits for her death animation (about 2 s).

## How it is built

- Numbers: `boss.phases` in `src/data/enemies.js`. Rules: `src/systems/bossPhases.js`, pure, used by both the game and the simulator.
- Look: one sprite variant per phase, from `scripts/blender/overmind.py`. Phase 3 is phase 2 tinted red.
- Matchups copy the titan's, and she is left out of the tower and hero lists, which players read from map 1.

## Balance

The modelled player looks ahead, so changing the last wave changes the whole run. With 2700 health, two titans and a 31 s countdown (was 29), it clears 18/18 waves with 8/10 lives (was 7/10), and auto-send is no harder than waiting for a clear. This map stays touchy: re-check after any change.

## Cost

Her sheets add 0.5 MB (1x) or 1.3 MB (2x) to the boot download, like every other enemy.
