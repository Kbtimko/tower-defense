# 2026-12-29 — project clean-up (#124)

**Accomplished:** Deleted `docs/captures`, `src/ui/HUD.js` and `scripts/validate-pr4.mjs`. Moved the rally and move scene tests onto a small fixture map. The two `runT4Sweep` tests now share the map 6 sweep. 4,914 tests pass, as before; lint, build and the desktop device flow (17/17) pass.

**Decisions made:**
- Only `GameScene.rally` and `GameScene.reposition` depended on map 0's layout. The other files in the grep use its id, name or lives, so they stay on the shipped map.
- `waveTiming.test.js` keeps all 50 timeout runs: on map 7 only `none` noticed one break, on map 9 only the two `ground` runs did.

**Where we left off:** PR #204 merged; a follow-up from `chore/124-unused-leftovers` deletes `burnSource` and map 0's old backdrop, which the user approved. With the user's yes, 16 old worktrees were removed without `--force`; `release-zip`, `tower-art-42` and `blender-maps-2` stay.
