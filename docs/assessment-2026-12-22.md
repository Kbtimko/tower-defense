# Last Light: where it stands, and what professional grade needs

**Date:** 2026-12-22. **Basis:** `visual/integration` at `a0ea621`: code, wave and tower tables, balance report, captures, backlog. Not a fresh hands-on playtest; no human playtest results exist beyond the phone half of G3. Maps are numbered as the player sees them, 1 to 10 (the code's ids are one lower).

## Verdict

The game is **well built and thin**. Engineering, responsiveness and presentation are near a professional indie standard. The part players judge a tower defense by, the decisions they make each wave, is not. Since late November nearly every item shipped was harness, lint or edge-case work; the next stretch should go into the game itself and into getting it in front of players.

## Scorecard

| Area | State | Evidence |
|---|---|---|
| Engineering | Strong | 4,423 tests pass, lint and build clean, shared sim and game logic, 60 fps perf gate on all 10 maps |
| Devices and input | Strong | Mouse, touch and keyboard; desktop, iPhone, Pixel and iPad flows automated |
| Presentation | Good | Title, story world map, results, tier looks, juice. HUD and rings still use emoji icons |
| Towers | Good, one gap | 6 towers, 12 tier-4 branches with real mechanics. **No targeting choice: always "first"** |
| Heroes and meta | Good | 4 heroes, 12 abilities, 25-node tree |
| **Enemies** | **Weak** | **6 types that differ in HP, speed, armour, flying and tower/hero matchups. None has an ability** |
| **Bosses** | **Weak** | The titan is a bigger stat block; map 10 ends on the same titans (36 of them) met on map 6 |
| **Level variety** | **Weak** | Every map is one path. Later maps scale by count: 190 phantoms on map 10 |
| **Replay value** | **Missing** | No difficulty levels, endless or challenge mode. 10 maps, then done |
| **Onboarding** | **Weak** | Hints and a gentle map 1, but no guided first build / upgrade / send |
| Audio | Fair | Two tracks per map. One hit sound for all enemies; three heroes reuse Rael's ability sounds |
| Accessibility | Fair | Reduced motion and keyboard focus. No colour-blind check, no key remapping |
| **Release readiness** | **Weak** | Production is 154 commits behind (last release 2026-11-24). No CI, favicon, share preview, crash reporting, or save reset/backup |
| **Player evidence** | **Missing** | Difficulty is simulated only; no outside player has been observed |

## What to do, in order

1. **Give the player more to decide:** tower targeting (#100), enemy abilities (#101), a real final boss (#102).
2. **Teach it, and give a reason to return:** guided first level (#103), difficulty levels (#104), endless mode (#105), a two-lane map (#106).
3. **Make it shippable:** CI (#107), page identity (#108), save tools (#109), crash and funnel reporting (#110).
4. **Finish the surface:** icon set (#111), missing sounds (#112), accessibility (#113).
5. **Put it in front of people:** release integration to main (#99), then five outside players (#114). Do this **alongside** 1, not after 4: it will reorder everything else.

## What to stop doing

Do not pick up more harness, lint or low-probability race items (#97 and the "not worth it" list) until steps 1 and 2 ship, unless one blocks them.

## Limits of a $0 budget

New enemies can reuse existing art with a tint and an ability effect, then take generated art later through the deferred-asset pattern. Hand-animated units at the level of the genre's leaders are not reachable without an artist.
