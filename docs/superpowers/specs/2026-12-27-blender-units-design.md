# Blender heroes, soldiers and sentry

Third batch of the approved art direction (approach A, 2026-12-26; pilot "go" 2026-12-27), after the towers.

## Why
The old units were one drawing each, rocked and slid to fake movement, and always seen from the side. Soldier tiers were the same drawing recoloured in code, scaled up, with a shield drawn over 4A.

## What
- **Heroes** (Rael, Dax, Vex, Mira): idle, walk, attack, fall, in three views. Each attack shows the weapon: energy blade, wrench, bow, flamethrower.
- **Soldiers**: five modelled tiers of the same moves. T1 cloth and short sword; T2 pads and small shield; T3 steel plate; 4A Vanguard blue with a tower shield; 4B Rapid Response gold with a two-handed sword.
- **Sentry**: tracks its target through 16 headings and fires from its barrels.
- Units face the road while walking and their enemy while fighting. The fallen drop where they stood, then vanish with their shadow.

## Decisions
- One trimmed atlas per unit, same packer as the towers. Direction rows reuse the brute's side/down/up rule.
- Order of size stays soldier < hero < tower, now measured on drawn pixels.
- The boot-time recolour, tier scaling and drawn shield are removed: real art replaces them.
- The soldier hit spark moved from the soldier's chest to the point between fighters, since they carry swords now.

## Not changed
Damage, ranges, speeds and hit timing. Mira's Flame Wave still fires left or right only, whichever way the hero faces.

## Approaches considered
- One flat side view per unit (cheaper, but units would still slide up and down vertical roads).
- Eight views (smoother turns, about 2.5 times the frames, little visible gain at 40 to 50 px).
- **Three views with mirroring (picked)**: matches the brute.
