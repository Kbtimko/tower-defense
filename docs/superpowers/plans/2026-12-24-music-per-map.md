# Music Per Map Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Hold only the menu track and the current map's music in memory.

**Architecture:** A small pure table maps a map id to its track keys. `AudioManager` requests those keys through `AudioScene`'s loader when a map's music is asked for, destroys music sounds when they end, and removes tracks no longer in the current set.

**Tech Stack:** Phaser 3.90 loader, audio cache and sound manager; Vitest with jsdom.

**Spec:** `docs/superpowers/specs/2026-12-24-music-per-map-design.md`

## Global Constraints
- No new dependencies. No change to volumes, fade lengths, or when music starts and stops.
- The menu never waits for audio (`BootScene` and `AudioScene` keep their roles).
- Effects and `menu` stay cached for the whole session.
- Never remove a cached track while a sound still uses it.

## Review Focus
- Retry of the same map during the 500 ms fade: no removal, no second download.
- Quick map A, menu, map B: A's late tracks are neither played nor kept.
- A failed or never-answered decode does not stop later maps from having music.
- Ten map visits leave as many sounds and cached tracks as one.
- Boss maps 4 and 9 still switch to the boss track.

### Task 1: Per-map loading and release

**Files:**
- Create: `src/data/music.js`, `src/data/music.test.js`
- Modify: `src/systems/AudioManager.js`, `src/systems/AudioManager.test.js`, `src/scenes/GameScene.js` (the boss music condition near `_bossMusicTriggered`), `src/scenes/AudioScene.js` (comment, only if it is now wrong)

**Interfaces:**
- Produces: `BOSS_MUSIC` (`{ 4: 'boss-mid', 9: 'boss-final' }`) and `musicKeysFor(id): string[]` in `src/data/music.js`. For `'menu'` it returns `['menu']`; for a map, ambient, combat, then the boss track if it has one.
- `AudioManager`'s public methods keep their names and arguments.

- [x] **Step 1:** Failing tests for `musicKeysFor`: every map id in `maps.js`, both boss maps, `'menu'`; every key it returns has an `.ogg` and an `.mp3` under `public/audio/music`, and every shipped track is returned for some id.
- [x] **Step 2:** Failing `AudioManager` tests, one per edge case in the spec, against a fake whose loader, cache and sounds follow Phaser's rules (a key already cached, listed or in flight is not added again; `start` does nothing while loading; `cache.remove` drops the key; `destroy` takes the sound out of `game.sound.sounds`). Rewrite the existing test that expects every track at boot.
- [x] **Step 3:** Implement. Check in Phaser's source, not from memory: adding a file while the loader is running, starting an idle loader, the state after a decode that never answers, and destroying a sound inside its own fade callback.
- [x] **Step 4:** Run the audio, AudioScene, BootScene, GameScene and MapSelectScene tests, lint and build. Check that each edge-case test fails when its rule is removed. Commit (`feat: load a map's music when it opens and free it on leaving (#117)`).

### Task 2: Live proof (controller)
- [x] **Step 1:** Production build, base against branch: cached keys, sound count, decoded bytes and music download at the menu, in a map, and after visiting several maps.
- [x] **Step 2:** Hold back one decode and fail one download; later maps still have music.
- [x] **Step 3:** Full suite, then the desktop and iphone device flows.

Landed: fec72b8, review clean. 4,599 tests; device flow desktop 17/17, iphone 18/18; memory figures are in `.claude/notes.md`.
