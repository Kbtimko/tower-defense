# Blender art pilot

3D models scripted in Python, rendered headless to 2D sheets. Needs Blender 5.2 LTS
(`brew install --cask blender@lts`), and Pillow for `/usr/bin/python3`.

See it: open the game with `?art=new` (any build, including Vercel previews).
Dev build, straight into a fight: `?debug=1&art=new&map=0&wave=5&build=barracks@0:1,cannon@2:2,cannon@5:3&autosend=1`.

Rebuild, with `W` as any scratch folder:

```
blender -b --factory-startup -P scripts/blender/brute.py -- --out $W/brute
blender -b --factory-startup -P scripts/blender/cannon.py -- --out $W/cannon
/usr/bin/python3 scripts/blender/pack.py $W/brute $W/cannon
node scripts/blender/squeeze.mjs
node scripts/blender/layout.mjs > $W/layout.json
blender -b --factory-startup -P scripts/blender/terrain.py -- --layout $W/layout.json --scale 1.2961 --out assets-src/backgrounds/map_0_outpost_sigma_pilot.png
ART=new npm run optimize-assets
```

- `lastlight.py`: camera (50 degrees), light, toon materials and ink outline shared by everything.
- Sheets have one row per direction. The camera angle is repeated in `src/systems/spriteHeading.js`.
- Moving a road point or pad in `src/data/pilotArt.js` means re-rendering the terrain: both are painted in.
