# No wave clear after the game is over — design (#92)

**Backlog:** #92 `[auto]`, raised 2026-12-04 by the #91 final review. Self-approved under the `[auto]` rule.

## The ask, literally

> When the last enemy of a wave leaks for the last life, `loseLife()` emits `game:defeat` synchronously inside `_updateEnemies` (`GameScene.js` ~1005), but `update()` checks `over` only at its top, so `_checkWaveComplete()` (~900, no guard) still runs that frame: it pays `WAVE_CLEAR_BONUS`, and on a non-final wave with a beat due it holds the countdown and shows the story banner behind the results screen (z 25 under results z 26). Dismissing it calls `countdown.resume()`/`_updateWaveButton()` after the game is over. Fix: `if (this.over || this.won) return;` at the top of `_checkWaveComplete`, matching `_onVictory`'s guard; test with the live-scene harness.

## Verified (2026-12-04, `837da06`)

- `update()` returns early on `over || won` only at its top. The rest of the frame (`_updateEnemies` … `_checkWaveComplete()`) runs to the end.
- A leak calls `economy.loseLife()`. At 0 lives that synchronously emits `game:defeat`, and `_onDefeat` sets `over`, commits the stats and shows the results screen, all before `_checkWaveComplete` runs.
- `_checkWaveComplete` has no game-over guard. `_onVictory` does: "a leak that ends the game earlier in the same frame wins the tie".

## Design

`_checkWaveComplete()` starts with `if (this.over || this.won) return;`, with a one-line *why* comment (a leak can end the game earlier in the same frame). Nothing after the game ends is paid, held or shown.

## Approaches

1. **Guard `_checkWaveComplete` (chosen).** It is the one function the late frame reaches, and the same tie rule `_onVictory` already states.
2. **Return from `update()` right after `_updateEnemies` when `over`.** That stops every later system in the defeat frame (towers, projectiles, hero, particles), a wider behaviour change for one bug. Rejected.
3. **Defer `game:defeat` to the next frame.** That changes the timing of the results screen and the stats commit. Rejected.

## Rulings (mine)

- **`won` is guarded too.** It is unreachable today, because victory clears `waveMgr.active` first, but it mirrors `_onVictory` and costs nothing. If wrong: nothing.
- **`waveMgr.active` stays true after a defeat.** Nothing reads it once the game is over: `update()` returns early, and RETRY builds a new `WaveManager`. If wrong: a stale `active` flag on a dead level.

## Edge cases

| Case | Expected |
|---|---|
| wave 3 cleared on map 0 (beat at 3), game not over | bonus paid, countdown held, banner shown (control) |
| the same, after `_onDefeat()` in that frame | no bonus, countdown not held, no banner |
| the same, after the game is won | nothing |
| final wave cleared after a defeat in the same frame | no `_onVictory` call (it was already a no-op) |

## Live verification

The same-frame last leak is hard to drive live. The live-scene harness runs the real `create`, `_onDefeat` and `_checkWaveComplete` against the shipped markup. Live: `npm run matrix` stays green, since the flows include defeat and victory.
