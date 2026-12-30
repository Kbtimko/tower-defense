# Blender enemies

Fourth batch of the approved art direction (approach A, 2026-12-26), after the towers and the units.

## Why
Six of the seven enemies were one drawing each, seen from the side and rocked to fake a walk. They had no attack. The Mender was a brute tinted green, and the Colossus was drawn smaller than the Brute it outranks.

## What
- **Drone, Skitter, Mender, Colossus, Phantom, Titan** in Blender, each its own creature, in side, front and back views.
- **Walk** with planted feet, **attack** while held by a soldier or hero, **fall** with the lights going out, then dissolve.
- The Phantom flaps instead of walking and has no attack, because nothing can block a flyer.
- Sizes follow the art bible targets, measured on the drawn pixels.

## Decisions
- One trimmed atlas per enemy, using the packer and the side/front/back rule the units use.
- Walk speed is computed from the enemy's speed and its stride, so a balance change cannot make the feet slide.
- The pre-4.3 footprint test is removed. It held enemies at the old small sizes, which the art bible targets replace.

## Not changed
Health, speed, armour, rewards, hit radius and hit timing. The Brute keeps its pilot art.

## Approaches considered
- Eight views: smoother turns, about 2.5 times the frames, little visible gain at these sizes.
- Reusing one rig for all six: less work, but they would move alike, and telling them apart at a glance is the point.
- **One shared leg system, six bodies (picked)**.
