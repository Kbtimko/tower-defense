# Mute and volume changes hold while music fades (#122)

Approved under the `[auto]` tier.

## Problem
`_fadeTo` in `src/systems/AudioManager.js` fixes its target volume when the fade starts. Each 50 ms step then writes that old volume over any change made in Settings. Every fade has the fault: into and out of combat (1.5 s), and on leaving a map (0.5 s). The existing test checks the volume before a fade step has run, so it passes.

## What a player can hit
Less than the backlog item says. Settings opens only from the world map, so nobody can mute during a wave. The one reachable case is leaving a map: Settings can be opened about 0.25 s into the 0.5 s fade, and the old music is then heard for the last 0.25 s despite the mute. The combat fades would become reachable if a level ever gets a mute control.

## Design
Each music sound carries `__level`, from 0 (silent) to 1 (full). Its volume is always `__level` times the music volume set in Settings (0 when muted).
- `_startLayer` sets the level: 0 for a combat track outside combat, otherwise 1.
- `_fadeTo` moves the level and reads the current music volume at every step.
- `_reapplyActiveVolumes` uses the level, which replaces its special case for a silent combat track.

Fade lengths, step size and sound effects do not change.

## Approaches
1. **Fade a level (chosen):** one rule for every case, and slightly less code.
2. Restart the fade on each change: needs every fade's end point and time left, and a slider drag restarts it repeatedly.
3. Phaser's global mute: fixes mute but not the sliders.

## Edge cases
- Mute during a fade in: silent at once, at every later step, and after it ends.
- Unmute during a fade: the fade carries on from where it would have been.
- Volume moved during a fade: takes effect at once in proportion, and the fade ends at the new volume.
- Mute during the wave-end fade, or while leaving a map: silent; the old tracks are still removed when the fade ends.
- Muted before the fade starts, then unmuted during it.
- Unmute during a fade out: no jump back to full volume.
- Combat track outside combat: stays silent through any change.

## Done when
New tests fail on the old code and pass on the new, the full suite passes, and in a real browser every fading track stays at volume 0 after a mute: from the Settings panel just after leaving a map, and through the audio manager during a combat fade.
