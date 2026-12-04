# Story banner: no stale dismiss, no hidden tab stop — design (#78)

**Backlog:** #78 `[auto]`, raised by the #59 final review. Self-approved under the `[auto]` rule.

## The ask, literally

> `StoryManager.hideBanner()` never clears `_onDismiss`, so after a wave is sent while banner 1 of 2 is up, a later click on the hidden `#story-dismiss` would show banner 2 without holding the countdown, and a later send wouldn't hide it. It's unreachable while each map has at most 2 panels and the button can't be clicked or focused while hidden. Fix: clear the callback when `_startWave` hides a held banner (needs a small `StoryManager` API, e.g. `hideBanner({ clear: true })`).

## Verified (2026-12-03, `bbcde1f`)

- `StoryManager` (`src/systems/StoryManager.js`):
  - `showBanner(panel, onDismiss)` stores the callback and adds `.visible`.
  - `hideBanner()` only removes `.visible`.
  - The `#story-dismiss` click calls `hideBanner()`, then `_onDismiss()`.
- `GameScene._startWave` calls `storyMgr.hideBanner()` when the countdown is held, so a send mid-sequence leaves the callback armed. `_showDueBanners` chains dismisses through it.
- **The premise "can't be focused while hidden" is false.** The hidden banner only gets `transform` and `pointer-events: none` (`index.html` `.story-banner`). It is neither `hidden` nor `inert`.
  - **Measured** in the capture build (Chromium, map 0, banner hidden): Tab reaches `#story-dismiss`. The order is `… > exit-btn > 6 × tower-btn > wave-btn-wrap > story-dismiss`.
  - So Tab, then Enter, fires the stale callback.
  - Even with a single banner, the last callback (`_countdown.resume()` plus `_updateWaveButton()`) can run again after the dismiss, because focus stays on the now-hidden ✕.
- Two panels are due together when early sends carry a clear past two story waves (map 0 has panels at waves 3 and 7).

## Design (all in `StoryManager`; `GameScene` unchanged)

1. **`hideBanner()` clears `_onDismiss`.** A hide that is not a dismiss abandons the sequence. The unshown panels stay due for the next clear, as `_showDueBanners` already says.
2. **The dismiss click reads the callback first:** `const cb = this._onDismiss; this.hideBanner(); cb?.();`. A callback that shows the next banner then re-arms normally.
3. **The hidden banner is `inert`.**
   - `showBanner` removes the `inert` attribute.
   - `hideBanner` sets it.
   - The constructor syncs it to the current `.visible` state.
   - This uses `toggleAttribute('inert', …)`, so jsdom sees it.
   - An inert subtree takes no focus or clicks, so the off-screen ✕ leaves the tab order, and a focused ✕ loses focus when its banner hides.

## Approaches

1. **Clear inside `hideBanner`, plus `inert` (chosen).** Every hide path is covered, including any future caller, with no new API. `inert` removes the reachability the original triage relied on being absent.
2. **`hideBanner({ clear: true })` from `_startWave` only (the backlog's sketch).** This fixes the callback, but leaves an invisible tab stop, and the stale-repeat on a focused ✕. Rejected.
3. **`visibility: hidden` on the hidden banner.** This would also drop it from the tab order. But it has to be delayed until the 0.35 s slide-out ends, or the slide-out disappears. `inert` takes effect at once and doesn't touch the visuals. Rejected.

## Rulings (mine)

- **Widen the fix to `inert`.** The backlog text only asks for the callback. Its "unreachable" premise was false, and an invisible tab stop is its own accessibility bug. If wrong: one attribute, trivially reverted.
- **Focus is not moved anywhere when the banner hides.** A focused ✕ drops focus to `<body>`, which is the browser default for inert. If wrong: a keyboard user's next Tab starts from the top of the page. Moving focus to Send Wave is a design call left for later.

## Edge cases

| Case | Expected |
|---|---|
| dismiss click on a visible banner | hides, then calls its callback once |
| the callback shows the next banner | the next callback is armed, and the banner is visible, not inert |
| `hideBanner()` (a send) then a click on `#story-dismiss` | no callback runs |
| dismiss, then a second click (focus left on ✕) | the callback runs only once |
| a new `StoryManager` on a hidden banner | the banner is `inert` |
| a new `StoryManager` on a banner already `.visible` | not `inert` |
| `showBanner` | `inert` is removed |
| `hideBanner` | `inert` is set |

## Live verification (capture build, Chromium)

- **Tab order:** with the banner hidden, Tab never reaches `#story-dismiss` on head (it does on base). With a banner shown, Tab reaches it, and Enter dismisses.
- **The #78 sequence**, through `window.__game` with real input:
  1. Hold, then show two due panels.
  2. Click `#wave-btn` (a real click).
  3. Try Tab, then Enter, on the ✕.
  - **Base:** banner 2 appears with the countdown not held.
  - **Head:** nothing appears, and `#story-banner` stays hidden.
