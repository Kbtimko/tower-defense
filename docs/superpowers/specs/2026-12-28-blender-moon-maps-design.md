# Blender moon maps

Fifth batch of the approved art direction (approach A, 2026-12-26): maps 2 (Lunar Gate) and 3 (The Crater).

## Why
The user asked for better walk paths and tower placements. Both roads were short wiggles through the middle of the board, and the art was the old painted style with a drawn road on top.

## What
- **Lunar Gate:** a three-lane switchback using the whole board. Pads sit between the lanes and at the two hairpins. Shuttles on landing decks make it the transit hub the story describes.
- **The Crater:** the road wraps one giant terraced crater, with pads on the strip between road and rim, then climbs over a second bend to the gate.
- Road, pads, hive burrow and gate are painted into each backdrop, as on map 1.
- Difficulty is held at the old level by the balance simulator: 55% and 90% of lives kept.

## Decisions
- One terrain script with a colour set and prop list per map, not a script per map. Map 1's picture is unchanged.
- The colour grades on both maps are softened, because the old ones were tuned for the old art and drained the new colours.
- A test compares each painted backdrop with its map data, since the game no longer draws the road or pads there.

## Not changed
Waves, starting gold, lives, pad counts, tier limits.

## Approaches considered
- Keep the old roads and only repaint: no re-balancing, but it leaves the complaint standing.
- Tune with starting gold: it changes the first wave most, where these maps are meant to be gentle.
- **New roads, tuned with reward and wave countdown (picked)**.
