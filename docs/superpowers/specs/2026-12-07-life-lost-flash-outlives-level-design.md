# Life-lost flash outlives the level (#95) — design

**Ask (backlog #95):** the life-lost red flash (`#game::after`, class `life-lost-frame`, z 7, 450 ms) can outlive the level. Fix: remove the class in `shutdown()`.

## Why
A leak calls `_pulseLifeLost()`, which pulses `life-lost-frame` onto `#game`. `#game` is never hidden, so when the player leaves within 450 ms (Exit → Abandon, or RETRY from the defeat results) the red edge glow keeps playing over MapSelect or the first frames of the retried level. #93 fixed the same flaw for the boss pulse and toasts; its final review found this one.

## Goals / non-goals
- Goal: leaving the level by any path that runs `shutdown()` stops the frame flash.
- Goal: the next level's first leak still flashes (the class must not be left in a state that blocks `pulseClass`).
- Non-goal: the `.life-lost-pulse` on the lives counter. It lives inside `#hud-layer`, which is hidden on MapSelect, and `create()` already strips it via `_resetHudPulses()`.
- Non-goal: changing `_resetHudPulses()`. Its test pins it to `#hud-layer` only and asserts `#game` is untouched.

## Approaches
1. **Remove the class in `shutdown()`, next to the #93 `_waveBanner.hide()` call** (chosen). One line, same place as every other "outside #hud-layer" cleanup.
2. Widen `_resetHudPulses()` to also strip `#game`. Runs in `create()`, so the flash would still play over MapSelect after Abandon. Rejected.
3. A JS timer that removes the class after 450 ms. Adds a timer to clean up; doesn't stop the visible glow on exit. Rejected.

## Design
In `GameScene.shutdown()`, after `this._waveBanner?.hide();`:
`document.getElementById('game')?.classList.remove('life-lost-frame');`
and extend the #93 comment so it names the life-loss frame.

## Edge cases
- Abandon within 450 ms of a leak → class gone on MapSelect.
- RETRY within 450 ms → class gone when the new level starts; a leak in it still adds the class.
- No `#game` in the DOM: unreachable, and not tested. `#story-banner` is a child of `#game`, so `StoryManager.hideBanner()` already needs `#game` earlier in `shutdown()`. The `?.` stays only to match the sibling calls.
- Class not present → no-op.

## Left to the builder
Test placement: alongside the #93 block in `GameScene.shutdown.test.js`, using the live-scene harness.
