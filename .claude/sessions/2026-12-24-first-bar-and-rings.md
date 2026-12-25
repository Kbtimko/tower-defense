# 2026-12-24: first HP bar, ability rings (#115, #116)

## Done
- HP bar drawn once in the `Enemy` constructor, after the sprite, so the first hit no longer moves it.
- EMP and airstrike rings are open rings, 12 px stroke. The heal ring is unchanged.
- Airstrike and EMP sparks land on the target. They had landed at twice its coordinates since 2026-05-26.

## Learned
- My spec's 3 px stroke passed its tests and was nearly invisible: the stroke grows with the scale while the alpha fades. Only the captures showed it.
- `emitter.explode(count, x, y)` is relative to the emitter. A test that pins the call's arguments kept the fault in place; the new one checks emitter position plus offset.
- Desktop device flow failed 2 of 5 runs at different steps; the power log shows the Mac slept during both. Alternating runs of branch and base afterwards: 6 of 6 each.

## Open
- The airstrike ring is still faint past a third of its time on the red maps; the sparks mark the spot.
