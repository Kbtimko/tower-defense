# Blender towers: every weapon, every tier, one platform

**Ask (2026-12-27):** "all four tiers of all weapons should be generated on the same platform. pilot is a go"

**Reading:** both meanings hold. Every look (6 towers x T1, T2, T3, T4A, T4B = 30) is modelled and rendered in the Blender pipeline, and all 30 stand on one identical physical platform.

## Goals
- One octagonal steel platform with amber corners, the same shape and size for every weapon and tier, matching the painted pads.
- Every tier changes the weapon's silhouette. 4A and 4B are different machines.
- Archer, cannon and sniper follow their target and recoil. Mage, ice and barracks have idle motion; mage and ice have a cast.
- All tower art together stays near 25 MB decoded at 2x (built: 26.0 MB; the pilot's three cannon tiers took 35 MB).
- The Blender art becomes the game's art, not an option in the address.

## Not in this batch
Soldiers, heroes, other enemies, maps 2-10, tower stats.

## Approaches
- **A. Platform as its own image, weapons in one trimmed atlas per tower (chosen).** The platform is identical by construction, and stored once.
- **B. Platform baked into every frame.** No layering in the engine, but it repeats the platform hundreds of times and can drift between tiers.
- **C. Separate base and turret layers per tier.** Tiers could change the base, which is the opposite of the ask.

## Design
- `scripts/blender/towers.py` holds the platform and 30 weapons. Aiming weapons render the 9 headings from straight down through right to straight up; left headings are mirrored in the engine, like enemies.
- `scripts/blender/pack_towers.py` trims frames and writes `public/assets/sprites/towers/<type>.png` + `.json` at 1x and `@2x`.
- `EntitySprite` learns atlases and an optional `platform` image under the weapon. Entities without either are unchanged.
- Rank reads from silhouette plus the existing pips and T4 badge. No size scaling and no added embers for this art.
