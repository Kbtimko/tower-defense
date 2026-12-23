# Wave banner, boss pulse and toasts end with the level — design (#93)

**Backlog:** #93 `[auto]`, raised 2026-12-04 by the #91 final review. Self-approved under the `[auto]` rule.

## The ask, literally

> `#boss-frame` (z 7, above `#map-select` z 5) keeps its red edge pulse over MapSelect for up to 2.4 s after an Abandon just after a boss wave starts (`WaveBanner` has no teardown; `shutdown` only nulls `_waveBanner`). `.game-toast` (z 30, removed by a 1.5 s `setTimeout`) can sit over MapSelect for up to 1.5 s. Fix: clear both in `shutdown()`.

## Verified (2026-12-07, `origin/visual/integration` after #170)

- `#wave-banner`, `#wave-banner-boss` and `#boss-frame` sit in `#game` outside `#hud-layer` (index.html ~1297), so hiding the HUD at shutdown never hides them. Their `.show` class runs a CSS animation that ends at opacity 0 (`forwards`): 1.8 s for the wave line, 2.4 s for the boss line and the frame.
- `WaveBanner` has `show()` only. `shutdown()` sets `this._waveBanner = null` and nothing else.
- `_toast(msg)` appends a `.game-toast` to `#game` and removes it with a 1.5 s `setTimeout`. Nothing removes it at shutdown. `.game-toast` is used only by `_toast`.

## Design

1. **`WaveBanner.hide()`** removes `show` from all three elements. A missing element is a no-op, like `show()`.
2. **`GameScene.shutdown()`**, next to the #91 `storyMgr?.hideBanner()` call (the other overlay outside `#hud-layer`):
   - `this._waveBanner?.hide();`
   - remove every `#game .game-toast`.

The pending toast timer later calls `remove()` on a detached node, which does nothing.

## Approaches

1. **Clear in `shutdown()` (chosen).** It is the one place both Abandon and RETRY pass through, and where #91 already clears the other overlay outside the HUD.
2. **Track toasts and timers on the scene and clear them by reference.** That adds state for a node query that already finds them. Rejected.
3. **Raise `#map-select` above the overlays.** That hides only the MapSelect case; a RETRY would still inherit them. Rejected.

## Rulings (mine)

- **The wave line and the boss line are cleared too, not just the frame.** Both are outside the HUD as well and would otherwise finish their fade over the next level after a RETRY. If wrong: nothing, since they fade out on their own anyway.
- **Toasts over the results screen are not touched.** A toast fired just before a defeat or victory can still show over the results for up to 1.5 s. That is a separate polish item, not "outliving the level". If wrong: a 1.5 s toast over the results remains.

## Edge cases

| Case | Expected |
|---|---|
| Abandon while the boss frame, wave line and boss line are showing | all three lose `show` |
| Abandon with one or more toasts up | no `.game-toast` left in the DOM |
| RETRY with both up | the new level starts with neither |
| a toast's timer firing after shutdown | no error |
| `hide()` with the elements missing | no throw |
| a boss wave in the next level | `show()` still pulses normally |

## Live verification

Probe base and head builds in the real game: start a boss warning and a toast, then Abandon. About 300 ms later on MapSelect, check `#boss-frame`'s computed opacity and count the toasts. Base: the frame is visible and the toast is still there. Head: neither. Plus `npm run matrix`.
