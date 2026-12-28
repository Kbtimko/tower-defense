# Blender art

3D models scripted in Python, rendered headless to 2D sheets. Covers all six towers
(five looks each), the four heroes, all five soldier tiers, the sentry, all seven enemies and all ten maps. Needs Blender 5.2 LTS (`brew install --cask blender@lts`),
and Pillow for `/usr/bin/python3`.

See it in a dev build: `?debug=1&map=0&wave=5&build=archer@0:3,mage@1:4a,cannon@2:4b&autosend=1`.

## Towers

Every tier of every weapon stands on the same platform image; only the weapon is rendered per tier.
With `W` as any scratch folder:

```
blender -b --factory-startup -P scripts/blender/towers.py -- --out $W/towers
/usr/bin/python3 scripts/blender/pack_atlas.py $W/towers towers 128
node scripts/blender/squeeze.mjs towers
```

- Quick look at one weapon: add `--type ice --tier t3 --preview 1`.
- Sizes, frame counts and muzzle points the game uses are in `src/data/towerArt.js`.
- Archer, cannon and sniper store 9 headings, straight down through right to straight up. The game mirrors them for the left.

## Heroes, soldiers and the sentry

```
blender -b --factory-startup -P scripts/blender/people.py -- --out $W/units
/usr/bin/python3 scripts/blender/pack_atlas.py $W/units units 160
node scripts/blender/squeeze.mjs units
```

- 648 frames. Render several at once with `--unit rael,engineer` and so on (heroes by name, soldiers `t1` to `t4b`, `sentry`), and wait for all of them before packing.
- Everyone shares one rig (`Rig`) and one set of moves (`Mover`), so a new character is a costume, a weapon and an attack.
- Three views: side, front and back. The game mirrors the side view for walking left.
- Frame counts, speeds and ground lines the game uses are in `src/data/unitArt.js`.

## Enemies (all but the brute)

```
blender -b --factory-startup -P scripts/blender/hive.py -- --out $W/hive
/usr/bin/python3 scripts/blender/pack_atlas.py $W/hive enemies 192 fade
for t in drone skitter mender colossus phantom titan; do node scripts/blender/squeeze.mjs enemies $t; done
```

- 405 frames. Render several at once with `--unit drone,skitter` and so on, and wait for all of them before packing.
- Squeeze by name as above: the brute's sheets are in the same folder and must not be squeezed again.
- `PPU` in `hive.py` sets each size. Change it there, not with `scale` in the game, or the ink line changes width. Then update that enemy's `stride`, `body` and `ground` in `src/data/enemyArt.js`.
- `fade` dissolves the corpse over its last two frames. The phantom has no attack, because nothing can block a flyer.

## Brute and painted maps

```
blender -b --factory-startup -P scripts/blender/brute.py -- --out $W/brute
/usr/bin/python3 scripts/blender/pack.py $W/brute
node scripts/blender/squeeze.mjs enemies brute3d
node scripts/blender/layout.mjs 0 > $W/layout.json   # map id
blender -b --factory-startup -P scripts/blender/terrain.py -- --layout $W/layout.json --scale 1.2961 --out assets-src/backgrounds/map_0_outpost_sigma_v2.png
npm run optimize-assets
```

- Every map is painted: the road and pads are part of the picture. Moving either in `src/data/maps.js` means rendering that map again, and `src/data/paintedBackdrop.test.js` fails until you do.
- `SITES` in `terrain.py` holds each map's colours, seed and props. A new map needs an entry there. `deck=True` draws a station deck (floor plates, hull modules, walkway) instead of a landscape; `core` puts a reactor at the end of the road and `breaches` cuts holes to space. A theme with a `void` entry floats the land in a starfield, with `crystals` (colour, clusters) growing on it. `hole` (x0, y0, x1, y1) opens the ground inside a lap. A theme with a `pool` entry fills low ground with liquid. `nest` starts the road at a hive inside the map; `growth`, `ruins` and `light` add hive growths, broken city blocks and a lighthouse. The burrow and gate follow the side the road starts and ends on.
- Balance the layout before rendering: `npm run balance -- --map 1`, then `npm run calibrate:autosend -- --map 1`.

## Shared

- Run `squeeze.mjs` once per pack. It is lossy, so a second run on the same files costs quality.
- `lastlight.py`: camera (50 degrees), light, toon materials and ink outline. The camera angle is repeated in `src/systems/spriteHeading.js`.
- `npm run art` and `art:apply` handle flat sheets only and refuse Blender art.
- Pads must be at least 52 px apart sideways or 40 px up and down, or two platforms overlap. `tierLookPadFit.test.js` checks every map.
