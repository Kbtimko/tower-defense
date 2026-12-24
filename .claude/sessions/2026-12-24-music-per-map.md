# 2026-12-24: load music per map (#117)

## Done
- `src/data/music.js` says which tracks a map needs, boss track included. `AudioManager` asks for them through `AudioScene`'s loader when the map opens.
- Music sounds are destroyed when they stop or finish fading, and tracks of a map the player has left leave the audio cache.
- Decoded audio at the menu fell from 235 MB to 16 MB, and is 53 MB on the heaviest of the maps measured (0, 1, 4, 9).

## Learned
- `sound.stop()` keeps the sound and its decoded track. Use `game.sound.remove(sound)`: on WebAudio, `destroy()` alone leaves it in the list until the manager's next step.
- Phaser's loader skips a key that is cached, listed or in flight, and picks up files added while it is running, so late requests need no queue of our own.

## Open
- #122: mute and volume changes are lost during a fade (older than this change).
- After a decode that never answers, Phaser's loader keeps the tracks it has loaded.
