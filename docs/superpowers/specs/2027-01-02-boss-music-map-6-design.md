# Mid-campaign boss music plays on map 6 (#125)

The user chose this on 2027-01-02: move `boss-mid` from map 5 to map 6.

## The fault
`boss-mid` belongs to Asteroid Belt (`mapId` 4) and waits for a titan. That map sends only colossi, so the track never plays, and every visit downloads it (0.7 MB) for nothing. Nothing tested that a cue enemy is really sent, except on the last map.

## Approaches
1. **Move the track to Titan's Reach (`mapId` 5), cue still a titan (picked by the user).** Its first titan is in wave 10 of 14, the first one in the campaign, and every later wave has one.
2. Keep map 5 and cue on a colossus (wave 9). Not picked: the colossus is not a boss.

## Design
- `src/data/music.js`: `BOSS_MUSIC = { 5: 'boss-mid', 9: 'boss-final' }`, `BOSS_MUSIC_CUE = { 5: 'titan', 9: 'overmind' }`. No other game code changes.
- `public/audio/ATTRIBUTIONS.md`: the "Boss-trigger" note names the right maps and cues.

Map ids count from 0; the player's map numbers count from 1.

## Behaviour and edge cases
- The track starts when the first titan spawns and plays to the end of the level. Later titans do not restart it.
- A retry starts on the map's own music again and waits for the titan.
- Map 5 keeps its own music and no longer downloads `boss-mid`. Map 10 is unchanged.
- Maps 7-9 send titans and keep their own music.
- Every shipped track is still asked for by some map (existing test).
