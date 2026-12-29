# PAUSED covers "Abandon level?" — design (#128)

Status: approved under the backlog's `[auto]` rule, 2026-12-29.

**Ask:** "PAUSED covers the 'Abandon level?' question. Settings and the Codex must stay above the box. Also make `#game-msg` inert in `SettingsOverlay`, as `CodexOverlay` does."

## Design

- `#game-msg` goes from z 20 to z 31, above PAUSED (30). Settings and the Codex are also 31 and come later in the document, so they still cover it.
- `#game-msg` gets `min-width: 340px`. PAUSED is 300 px wide and the box 297, so raising it alone leaves a slice of the "P" showing at the left edge (seen on desktop and iPhone sizes).
- `SettingsOverlay` makes `#game-msg` inert with `#hud-layer` while open in a level. Today Tab reaches Cancel behind it, which resumes the game.
- `_showConfirmExit` pauses only a running scene. Pause then Exit makes Phaser warn "Cannot pause non-running Scene".

## Approaches

1. **Raise and widen the box (chosen).** CSS only; the dimmed background still says the level is paused, and the word is back after Cancel.
2. Hide the word while the question is up. Needs state shared between two features that can open in either order.

## Edge cases

Pause then Exit; Exit then Pause; Cancel after each; auto-pause under the question; Settings and the Codex over it; Settings closed by button, Escape, backdrop, or the level ending; Settings on the world map; abandoning while paused.
