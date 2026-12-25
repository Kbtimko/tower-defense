# First HP bar and expanding rings (#115, #116)

Approved under the `[auto]` tier. Two small visual faults on one branch.

## #115: the first HP bar sits in the wrong place
`Enemy`'s constructor draws the bar before the sprite exists, so it is laid out from `def.radius`, inside the art. The first hit redraws it from the sprite and it jumps. Only healers get a second draw. **Fix:** draw the first bar once, after the sprite is created, for every enemy. Without art the radius layout stays.

## #116: EMP and airstrike rings draw as discs
Both rings are drawn at 1 px radius with a 3 px stroke and scaled up. Scaling a Graphics scales its stroke, so the outline covers the whole circle. The heal ring already avoids this: drawn at full radius, grown from 0 to 1. **Fix:** draw both the same way. Same colour, duration and final radius (airstrike 60 px, EMP the ability's radius). The width grows from 3 px to 12 px: the stroke thickens as the ring grows while its alpha fades, so a 3 px ring never looks thicker than about 0.75 px at full strength and can barely be seen. The heal ring stays at 3 px.

## Airstrike and EMP bursts land off target
Found while capturing the rings. The burst emitter is created at the target (x, y) and `explode` was given (x, y) again. Phaser treats `explode`'s position as relative to the emitter, so both bursts were drawn at (2x, 2y), away from their ring and often off the board. **Fix:** call `explode` with the count only. The shared muzzle, impact, trail and status emitters sit at (0, 0), so their positions are already correct.

## Approaches
Reuse `_expandingRing` for both rings (chosen); or redraw the stroke every frame, which costs more for no gain.

## Non-goals
Ring colours, timing, ability numbers, and whether the airstrike ring matches the blast radius.

## Edge cases
- An enemy without registered art keeps the radius layout.
- The healer badge still sits above the bar from the first frame.
- Healer, flyer and boss bars do not move on the first hit.
- The fix changes nothing in `spawnHealRing`.

## Done when
In the running game, frozen before and after: the bar's position is the same before and after an enemy's first hit, and both rings are open circles with the map visible inside.
