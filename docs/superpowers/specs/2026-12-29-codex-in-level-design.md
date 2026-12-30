# The Codex during a level — design (#127)

Status: approved under the backlog's `[auto]` rule, 2026-12-29.

**Ask:** "The Codex in a level has the faults Settings avoids. Copy what #126 did in `_openSettings` and `SettingsOverlay`."

## What is wrong today

| Fault | Cause |
|---|---|
| PAUSED is drawn across the Codex text | `#codex-overlay` is z 20, `#paused-overlay` 30 |
| Space resumes the game behind the Codex; Q/W/E and Escape reach the level too | `UIScene._onKeyDown` stands down for Settings only |
| Closing the Codex resumes the game under "Abandon level?" | `_openCodex` checks `_userPaused`, not whether the scene was running |
| Space twice, or the Pause button twice, does the same without the Codex | `_onPauseToggle` always resumes |
| Tab and Enter reach the HUD behind it; inspector cards (z 40, 45) sit over it | nothing makes the HUD inert or dismisses the cards |
| Leaving a level with the Codex open calls `resume` on a scene shutting down | `close()` always runs `onClose` |

## Design

- `#codex-overlay` goes to z 31, the same as Settings: above PAUSED (30), below the story dialog (55).
- `CodexOverlay.open` takes `inLevel`; with it, `#hud-layer` and `#game-msg` ("Abandon level?") are inert and focus moves to `#codex-overlay-inner` until close. `close({ notify: false })` skips `onClose`. `isOpen` and the backdrop press guard are as in Settings.
- `_openCodex` follows `_openSettings`: nothing if already open; close the radial and the inspector cards; pause and later resume only if the level was running.
- `UIScene` ignores level keys while either panel is open.
- `_onPauseToggle` does not resume while "Abandon level?" is up. It still clears the player's pause, so Cancel then resumes the level.

## Approaches

1. **Copy the Settings behaviour (chosen).** Small, already proven in #126.
2. A shared base class for both panels. Less repetition, but it rewrites two working panels to save a few lines.

## Not changed

The Codex from the world map: focus and the HUD are left alone there. Its content, layout and tabs. Whether PAUSED is drawn over the "Abandon level?" box itself.

## Edge cases

Level running, paused by the player, or paused by "Abandon level?"; auto-pause (tab hidden, phone turned) while open; a second press; level won or lost; no inspector; closed by button, Escape, held Escape and backdrop; level left with it open; the next open after that from the world map.
