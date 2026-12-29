# Settings during a level (#126)

Status: approved by Keith, 2026-12-29
Branch: `feat/126-settings-in-level`, started from #206 (`fix/122-mute-during-fade`). PR into `visual/integration`.

## What was asked

"No mute or volume control during a level. Settings opens only from the world
map, so silencing the game mid-level means abandoning the level."

Goal: a player can mute or change the volume without leaving the level.

## Approaches

| | Trade-off |
|---|---|
| A. One-tap mute button | Fastest, and the game keeps running, but no volume control. Needs a new speaker icon. |
| **B. Settings button (picked by Keith, 2026-12-29)** | Mute and volume in the panel players already know. Two taps, and it pauses the game. |
| C. Sound controls on the pause screen | Adds nothing to the level screen, but is harder to find. |

## What the player gets

1. **A Settings button in the right rail, below Send Wave.** Same width as Send
   Wave, one cell high, labelled `🔧 Settings`. It sits near the bottom of the
   rail, and the tower and wave buttons do not move.
2. **It pauses the level and opens the existing Settings panel.** Closing the
   panel (CLOSE, Escape or a click outside it) resumes the level. If the player
   had already paused, or the "Abandon level?" question is showing, the level
   stays paused.
3. **Changes apply at once and are saved**, exactly as from the world map:
   volumes, mute, reduce motion and auto-send. Graphics keeps its existing note
   that colour grading applies from the next level.
4. **The Progress block is hidden in a level** (copy, load and reset the save),
   so nobody erases or replaces their progress mid-level. It still shows on the
   world map.

## Two problems the code would cause

- **PAUSED would print across the panel.** That layer (z 30) is above Settings
  (z 16). Settings moves to z 31. It stays below the story dialog (55), the
  title screen (60) and the rotate prompt (1000).
- **Level keys work behind the panel.** Space would resume the game while the
  panel is open, and Q, W and E would trigger hero abilities. While Settings is
  open the level ignores all its keys, so Escape only closes the panel.

## Cases to cover

| Case | Expected |
|---|---|
| Open while running, then close | Pauses, then resumes |
| Open while paused by the player | Still paused after closing, PAUSED showing again |
| App hidden, or phone turned to portrait, while open | Auto-pause sticks; closing does not resume |
| "Abandon level?" showing | Closing Settings does not resume under the question |
| Radial build menu open | Closes first, as Exit does |
| Level already won or lost | Button does nothing |
| Pressed twice | One panel, no second pause |
| Leave or retry the level | Panel closed, nothing left listening, no resume of a dead scene |
| World map Settings after a level | Progress block is back |
| Auto-send turned off during a countdown | No automatic send when it ends |
| Mute during a wave's music fade | Silent at once and stays silent (needs #206) |

## Checks

- Unit tests written first, each shown to fail without its change.
- Full suite, lint and production build.
- Browser check on desktop and iPhone: mute, volume, each pause case, and Space
  and Q with the panel open.
- The device flow opens Settings in a level, checks the 44 px touch targets, and
  confirms the button does not overlap the wave button.

## Not included

- A mute shortcut key, or a one-tap mute button (option A).
- **Codex in a level.** From the code it has the same two problems (PAUSED over
  the panel, Space resuming behind it). To be confirmed in the browser and
  logged as its own backlog item.
