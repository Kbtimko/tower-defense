# Mute During Music Fades Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:subagent-driven-development.

**Goal:** Mute and volume changes hold while music fades.
**Architecture:** each music sound carries a 0..1 `__level`; volume is always level times the current music volume.
**Tech Stack:** plain JavaScript ES modules, Phaser 3 sounds, Vitest 2.
**Spec:** `docs/superpowers/specs/2026-12-29-mute-during-fade-design.md`

## Global Constraints
- Change only `src/systems/AudioManager.js` and `src/systems/AudioManager.test.js`.
- Fade lengths (1500 ms, 500 ms), the 50 ms step and sound-effect behaviour stay as they are.
- Do not edit or remove existing tests. Comments say why, not what.

### Task 1: Fade a level, not a volume

**Files:** Modify `src/systems/AudioManager.js`; Test `src/systems/AudioManager.test.js`

- [x] **Step 1: Add the failing tests**, directly after the `volume and mute reach every playing track, faded-out ones included` test, inside the same `describe` (it has `boot`, `openMap`, `game`, `am`):

```js
  describe('settings changed while music fades', () => {
    const FULL = 0.8 * 0.6; // default master x music
    const volumeOf = key => game.find(key).volume;
    // Every 50 ms step, so a single stale write is caught.
    const volumesDuring = (key, ms) => Array.from({ length: ms / 50 }, () => {
      vi.advanceTimersByTime(50);
      return volumeOf(key);
    });
    const allZero = n => Array(n).fill(0);

    beforeEach(() => { boot(); openMap(0); });

    it('mute during the fade into combat stays silent to the end', () => {
      am.setCombatActive(true);
      vi.advanceTimersByTime(500);
      expect(volumeOf('map-0-combat')).toBeGreaterThan(0);
      am.setMuted(true);
      expect(volumesDuring('map-0-combat', 1500)).toEqual(allZero(30));
      expect(volumeOf('map-0-ambient')).toBe(0);
    });

    it('unmute during a fade carries on from where the fade has got to', () => {
      am.setMuted(true);
      am.setCombatActive(true);
      vi.advanceTimersByTime(750);
      am.setMuted(false);
      expect(volumeOf('map-0-combat')).toBeCloseTo(FULL / 2);
      vi.advanceTimersByTime(750);
      expect(volumeOf('map-0-combat')).toBeCloseTo(FULL);
    });

    it('a volume change during a fade applies in proportion and sets where it ends', () => {
      am.setCombatActive(true);
      vi.advanceTimersByTime(750);
      am.setMusicVolume(0.2);
      expect(volumeOf('map-0-combat')).toBeCloseTo(0.8 * 0.2 / 2);
      vi.advanceTimersByTime(750);
      expect(volumeOf('map-0-combat')).toBeCloseTo(0.8 * 0.2);
    });

    it('mute during the fade out of combat stays silent, and unmute does not bring the track back', () => {
      am.setCombatActive(true);
      vi.advanceTimersByTime(1500);
      am.setCombatActive(false);
      vi.advanceTimersByTime(500);
      am.setMuted(true);
      expect(volumesDuring('map-0-combat', 1500)).toEqual(allZero(30));
      am.setMuted(false);
      expect(volumeOf('map-0-combat')).toBe(0);
      expect(volumeOf('map-0-ambient')).toBeCloseTo(FULL);
    });

    it('mute while leaving a map silences the old track, which is still removed', () => {
      const old = game.find('map-0-ambient');
      am.stopMusic(500);
      vi.advanceTimersByTime(200);
      am.setMuted(true);
      expect(volumesDuring('map-0-ambient', 250)).toEqual(allZero(5));
      am.setMuted(false);
      expect(old.volume).toBeCloseTo(FULL * 0.1); // no jump back to full
      vi.advanceTimersByTime(50);
      expect(old.destroyed).toBe(true);
      expect(game.sound.sounds).toEqual([]);
    });
  });
```

- [x] **Step 2: Run** `npx vitest run src/systems/AudioManager.test.js`. Expected: all five new tests FAIL on volume values, every existing test passes.

- [x] **Step 3: Implement** in `src/systems/AudioManager.js`:

In `_reapplyActiveVolumes`, replace the whole `if (s.__channel === 'music') { ... } else { ... }` with:
```js
      s.setVolume(s.__channel === 'music' ? s.__level * musicVol : sfxVol);
```

In `_startLayer`, replace the last two lines with:
```js
    if (!sound) return;
    // Volume is always level x the music setting, so a fade never overwrites a mute.
    sound.__level = layer === 'combat' && !this._music.combatActive ? 0 : 1;
    sound.play({ volume: sound.__level * this.getEffectiveVolume('music'), loop: true });
```

In `setCombatActive`, replace the `const target` line and the `_fadeTo` call with:
```js
    this._fadeTo(this._music.combat, active ? 1 : 0, 1500);
```

In `_fadeTo`, rename the parameter `targetVol` to `targetLevel` and replace the body lines that use it:
```js
    const start   = sound.__level;
    const delta   = (targetLevel - start) / steps;
```
```js
      sound.__level = i >= steps ? targetLevel : start + delta * i;
      sound.setVolume(sound.__level * this.getEffectiveVolume('music'));
```

- [x] **Step 4: Run** `npx vitest run src/systems/AudioManager.test.js src/scenes/MapSelectScene.menuMusic.test.js` and `npx eslint src/systems`. Expected: all pass, exit 0.

- [x] **Step 5: Commit** both files by name: `fix(audio): mute and volume changes hold while music fades (#122)`, ending with the attribution lines given in the dispatch.

_Done 2026-12-29 in `4388a48`: the five new tests failed first, then passed. Review: no findings in the change._
