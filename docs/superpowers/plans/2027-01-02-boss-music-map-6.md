# Boss music on map 6: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task.

**Goal:** `boss-mid` plays on Titan's Reach (`mapId` 5) when its first titan spawns.

**Spec:** `docs/superpowers/specs/2027-01-02-boss-music-map-6-design.md`

## Global Constraints
- Vanilla JS; no new files. Explicit `git add` paths only.
- Assertions may move to the new map id. None may be removed or loosened.

### Task 1: Move the track

**Files:** modify `src/data/music.js`, `public/audio/ATTRIBUTIONS.md` (the "Boss-trigger" note, about line 77); tests `src/data/music.test.js`, `src/scenes/GameScene.startWave.test.js`, `src/systems/AudioManager.test.js`.

- [x] **Step 1: Tests first.**
  - `music.test.js`: `musicKeysFor(5)` is `['map-5-ambient', 'map-5-combat', 'boss-mid']`, `musicKeysFor(4)` is `['map-4-ambient', 'map-4-combat']`, and `BOSS_MUSIC` equals the spec's value. Replace the map-10-only cue test with one over every key of `BOSS_MUSIC`: the cue is defined and `MAP_WAVES[id]` sends it. Assert `BOSS_MUSIC` and `BOSS_MUSIC_CUE` have the same keys.
  - `GameScene.startWave.test.js`: the `it.each` row becomes `[5, 'boss-mid', 'titan']`. "a map without a boss track keeps its music" covers map ids 4 and 6 with a titan.
  - `AudioManager.test.js`: tests that open map 4 for its boss track use map 5 and its keys. Add: opening map 4 does not ask for `boss-mid`.
- [x] **Step 2: Run** the three files. Expected: the new and moved assertions fail, including the every-key cue test for map id 4.
- [x] **Step 3: Implement** the two constants and the note.
- [x] **Step 4: Run** the three files and any other test naming `boss-mid` or `BOSS_MUSIC`. Expected: all pass.
- [x] **Step 5: Mutation check:** (a) track back on 4 with its cue, (b) cue for 5 changed to `'overmind'`, (c) cue for 5 removed. Name the failing test for each. Restore.
- [x] **Step 6: Commit** `fix(audio): play the mid-campaign boss track on map 6 (#125)`.
  Landed 14542ec; diff reviewed, no findings. 5,018 tests, lint and builds 0, music check clean in both engines, desktop 18/18, iPhone 19/19.
