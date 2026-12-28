# 2026-12-27: Blender enemies

- #194 was merged; removed the two finished worktrees.
- Modelled six enemies on one shared leg system: Drone, Skitter, Mender, Colossus, Phantom, Titan.
- The first full render was too big (the Drone was wider than the Brute). Re-rendered at the art bible sizes, because scaling in the game would thin the ink line.
- Walk speed is now computed from each enemy's speed and stride.
- 13 tests were pinned to the old sheets. Rewrote them, added `enemyArt.test.js`, and broke the code in 8 places to prove the tests notice.
- `sharp(...).extract().stats()` reads the whole image, not the crop. Read the raw buffer instead.
