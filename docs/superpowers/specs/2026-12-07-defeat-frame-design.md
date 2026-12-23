# The defeat frame stops simulating — design (#94)

**Backlog:** #94 `[auto]`, raised 2026-12-07 by the #92 final review. Self-approved under the `[auto]` rule.

## The ask, literally

> After `_updateEnemies` triggers `_onDefeat`, `update()` still runs `_updateTowers`, `_updateProjectiles`/`_dealDamage`, `_updateHero`, soldiers and area effects that frame: each kill calls `economy.earn`, `kills++`, `_updateHUD` and `_coinFx.spawn` … the HUD gold/kills drift from the results chips; hero XP can rise too. `_updateCountdown`/`_renderWaveButton` also run (a live "Send Wave 4" countdown showed behind the defeat screen in the #92 probe). Fix options: return from `update()` when `over` right after `_updateEnemies` …, or guard `_killReward` and the countdown. Check the results numbers stay the source of truth.

## Verified (2026-12-07, `70a6882`)

- `update()` checks `over || won` only at its top. The only call that can end the game in a frame is `economy.loseLife()` in `_updateEnemies`, which emits `game:defeat` synchronously; `_onDefeat` commits the stats and opens the results with `kills` and `economy.earned` as they stand.
- Kills that pay: `_dealDamage` (towers, projectiles, soldier melee, area effects) and `_updateHero`'s death sweep. Both run after `_updateEnemies` — except soldier melee, which runs **inside** the `_updateEnemies` loop, so an enemy later in the list than the last leaker can still be melee-killed for gold.
- `_coinFx.update` runs before the top return on purpose (coins already in flight land through game over). Only new coins are the problem.
- The draw block (`gfx.clear()` … `_drawTierRings()`) runs every live frame. After the game is over, nothing redraws, so whatever the defeat frame drew stays behind the results. `_onDefeat` has cancelled the selection, aim and rally modes by then, so today's defeat frame draws them cleared.

## Design

1. **`_updateEnemies`:** right after `loseLife()`/`_pulseLifeLost()` on a leak, `if (this.over) break;`. The sweep after the loop still runs, so the leaker is removed and faded as today.
2. **`update()`:** right after `this._updateEnemies(dt)`, `if (this.over) { this._drawFrame(dtMs); return; }`. The draw block moves, unchanged, into a new `_drawFrame(dtMs)` that the normal path calls at its end.

3. **`_onDefeat`** (added by the final review): cancel the countdown, re-render the wave button and disable it. After a defeat no frame renders the button again, so a countdown that was running would otherwise stay frozen behind the results as an enabled "Send Wave N (+Xg)" with its ring. A RETRY re-enables it: `create()` nulls `_waveBtnCache`, so the next level's first render rewrites `disabled`.

Nothing after the defeat pays gold, counts a kill, spawns a coin, grows hero XP, ticks the countdown or re-renders the wave button. The results numbers stay the source of truth because nothing changes after they are read.

## Approaches

1. **Stop the frame after `_updateEnemies`, plus the loop `break` (chosen).** One rule ("the simulation stops when the base falls") covers every system, including ones added later.
2. **Guard `_killReward`, the hero sweep and the countdown.** Three guards and the next new system would need its own. Hero XP and projectiles still run. Rejected.
3. **Defer `game:defeat` to the next frame.** Changes the timing of the results and the stats commit. Rejected (as in #92).

## Rulings (mine)

- **The defeat frame still draws.** Skipping it would leave the previous frame's selection ring, aim reticle or rally overlay drawn behind the results forever, since `_onDefeat` cancels them after that frame was drawn. If wrong: one extra draw on a frame nobody plays.
- **`won` is not added to the new guard.** Victory is decided in `_checkWaveComplete`, after every system has run, so there is nothing left in that frame to stop except the countdown render, which already refuses to auto-send after a win. If wrong: one countdown tick on the victory frame (unchanged from today).
- **The #92 guard in `_checkWaveComplete` stays.** It is now unreachable on the defeat path but still covers `won`. If wrong: one redundant line.
- **The button fix lives in `_onDefeat`, not in `waveButtonView`.** The defeat is the one moment it must change. If wrong: a disabled "Send Wave N" behind the results instead of a dedicated label.
- **Older hand-built test scenes get a real `WaveCountdown`** rather than a `?.` guard in `_onDefeat`; the real scene always has one from `create()`. If wrong: five fixture lines to revert.
- **A second leak in the same frame is not processed.** Lives are already 0, so the only difference is one `life-lost` SFX instead of two. If wrong: a missing duplicate sound on a lost level.

## Edge cases

| Case | Expected |
|---|---|
| a leak with lives left, a later enemy melee-killed the same frame (control) | kill counted and paid, every system runs, countdown ticks |
| the same with the last life | no kill, no gold, towers/projectiles/soldiers/hero/sentries/area effects/particles not run, countdown does not tick, wave button not re-rendered |
| the defeat frame | the frame still draws once (`gfx.clear` and the draw calls run) |
| a defeat with a countdown at zero (existing E6) | still no auto-send |
| coins already in flight at the defeat | still land (unchanged) |
| a countdown running when the base falls | countdown stopped; button reads "Send Wave N" with no ring or bonus, disabled |
| RETRY after that | the new level's button reads "Send Wave 1", enabled |

## Live verification

A probe on base and head builds: lives 1, a leaker at the end of the path, and a second enemy the real hero sweep kills that frame. Compare the HUD and `kills`/`economy.earned` with the results chips. Base: they drift. Head: they match. Plus `npm run matrix`.
