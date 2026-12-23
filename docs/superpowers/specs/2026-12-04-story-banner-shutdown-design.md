# A story banner doesn't outlive its level — design (#91)

**Backlog:** #91 `[auto]`, raised 2026-12-03 by the #78 final review. Self-approved under the `[auto]` rule.

## The ask, literally

> `GameScene.shutdown()` never hides `#story-banner`, which sits outside `#hud-layer`. Abandoning a level while a banner is up (and likely a restart or defeat while held) leaves it `.visible` over the world map; on MapSelect the cloned ✕ has no listener, so it can't be dismissed until a new level starts. Fix: `this.storyMgr?.hideBanner()` in `shutdown()` next to the clone loop (`GameScene.js:711`); live-check abandon, restart and defeat on MapSelect.

## Verified (2026-12-04, `a4906e2`)

- `shutdown()` (`GameScene.js:674`) hides `#hud-layer` and `#game-msg`, and clones the HUD buttons, including `#story-dismiss`. It never touches `#story-banner`.
- **Reproduced live on base** (`bbcde1f`, capture build):
  1. Show a held banner on map 0.
  2. Click `#exit-btn`, then Abandon.
  3. The banner ("INTEL — WAVE 3") stays `.visible` over the world map, the MapSelect briefing included.
- **Which ways out are reachable with a banner up:**
  - A banner is only up while the countdown is held, after a wave clears with no enemies left.
  - Victory can't: the final wave goes to `_onVictory`, not to a banner.
  - **Defeat can (corrected after the final review).** When the last enemy of a non-final wave with a beat due leaks for the last life, `loseLife()` emits `game:defeat` synchronously inside `_updateEnemies`. `update()` checks `over` only at its top, so `_checkWaveComplete()` (which has no `over` guard) still runs at the end of that frame and shows the banner behind the results screen. RETRY and MAP then go through `shutdown`, so this fix hides it. Showing the banner after a defeat at all is a separate bug: backlog #92.
  - **So Abandon and defeat-then-RETRY/MAP are the reachable paths.** Both go through `shutdown`.
- Since #78, `hideBanner()` also clears the dismiss callback and makes the banner `inert`.

## Design

`shutdown()` calls `this.storyMgr?.hideBanner()` just before the clone loop, with a one-line *why* comment: the banner lives outside `#hud-layer`, so hiding the HUD doesn't hide it.

## Approaches

1. **Hide it in `shutdown()` (chosen).** This is the single exit funnel for Abandon, RETRY and NEXT, and it is where every other piece of HUD state is reset.
2. **Hide it in `MapSelectScene.create()`.** That misses a RETRY into a new level, and it puts GameScene's DOM in another scene's hands, against the HUD-ownership rule. Rejected.
3. **Move `#story-banner` inside `#hud-layer`.** It is positioned against the map box, outside the HUD layer, on purpose (z-index and the slide-out). This is a layout change for a one-line state bug. Rejected.

## Rulings (mine)

- **The `?.` on `storyMgr`.** A shutdown that runs before `create` built the manager must not throw. If wrong: nothing; it is a no-op guard.
- **Defeat is covered by the same `shutdown` path rather than a separate live check.** The same-frame last-leak setup is hard to drive live, and the RETRY test runs the identical restart → `shutdown` path. If wrong: a defeat exit could leave a banner up, and the unit test would not see it.

## Edge cases

| Case | Expected |
|---|---|
| shutdown with a banner up | not `.visible`, `inert` |
| RETRY (restart) with a banner up | the new level starts with no visible banner |
| shutdown with no banner up | stays hidden and `inert` (no error) |
| shutdown before `storyMgr` exists | no throw (the `?.` guard, by review) |

## Live verification (capture build)

Repeat the probe on both builds: show a held banner, then Exit, then Abandon. Base leaves the banner `.visible` on MapSelect. Head leaves it hidden and `inert`. Take a screenshot of each.
