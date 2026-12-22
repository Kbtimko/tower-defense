# Tower Targeting Priorities (#100)

**Intent:** let the player choose which enemy a tower shoots. Every firing tower always picks the enemy furthest along the path, so a sniper wastes 200 damage on a drone while a titan walks past.

**Non-goals:** changing default behaviour or balance; targeting for barracks, heroes or sentries; saving the choice between levels; per-type default modes.

## Approaches

1. **Ring item that cycles modes (chosen).** One tap per step, stays open, needs no new surface, works by touch, mouse and keyboard and while paused.
2. A second radial with all four modes: one more tap and a new menu kind for four options.
3. A global setting per tower type: cheaper, but removes the per-tower decision that makes this worth having.

## Behaviour

- Modes, in cycle order: **First** (furthest along the path; default), **Last** (least far along), **Strong** (highest current HP), **Close** (nearest the tower).
- Ties: Strong and Close break ties by furthest along; any remaining tie keeps the earlier enemy in the list. First is exactly today's rule, so default play and the simulator are unchanged.
- Extra shots (archer Volley) follow the tower's mode; with too few enemies they still pad with the primary.
- Firing towers show a ring item at the west slot (180°, where the barracks shows Move): icon `◎`, caption the mode name. Tapping steps to the next mode; the ring stays open. It costs nothing, so it needs no confirm tap.
- The item peek reads `Target: Strong` with one line saying what it does. The tower inspector gains `Targets: Strong`.
- The choice survives upgrades and applies from the next shot; shots in flight keep their target. A new tower starts at First.
- Barracks has no such item or inspector line.

## Edge cases

No enemy in range (null, no shot); one enemy (every mode picks it); equal HP; equal waypoint index; an unknown or missing mode (treated as First); changed while paused; tower sold after a change.

## Success

Existing tests pass unmodified, except exact lists of ring items or inspector lines, which gain the new entry. `npm run balance` output is byte-identical to base. In the running game, two enemies in range and a mode change make the next shot go to the other enemy.
