# Plan: load a map's backdrop when the map opens (#120)

Spec: `docs/superpowers/specs/2026-12-23-map-backdrops-on-open-design.md`

## Global Constraints
- Vanilla JS, no new dependencies. Comments say why, not what. Match the style around you.
- Test first: watch each new test fail for the right reason. Stage explicit paths only.
- Texture keys stay `bg_map_<id>`. `MAP_OPEN_WAIT_MS = 10000`.

## Task 1: move the backdrop load from boot to map open

**Create `src/systems/mapBackdrop.js`:**

```js
import { backgroundUrl, pickBackgroundVariant, mapCssWidth } from './backgroundAsset.js';
import { attachLoadingBar } from '../ui/loadingBar.js';
import { rescueSlowLoad } from './slowLoadRescue.js';

// Long enough for the slow-load rescue (starts at 4 s) to fetch one picture. The level
// is playable without it, so a dead network must not keep the player out.
export const MAP_OPEN_WAIT_MS = 10000;

export const backdropKey = map => `bg_map_${map.id}`;

export function queueBackdrop(scene, map) {
  const variant = pickBackgroundVariant({
    mapCssWidth: mapCssWidth(scene.game.canvas?.getBoundingClientRect().width),
    dpr: window.devicePixelRatio,
  });
  scene.load.image(backdropKey(map), backgroundUrl(map.backgroundImage, variant));
}

// Call from preload(): the scene's create() then waits for the picture, up to the limit.
export function preloadBackdrop(scene, map) {
  if (scene.textures.exists(backdropKey(map))) return;
  const { load } = scene;
  attachLoadingBar(scene);
  rescueSlowLoad(load);
  queueBackdrop(scene, map);
  // Phaser's progress counts whole files, so with one file the bar would sit at 0%.
  load.on('fileprogress', (_file, p) => load.emit('progress', p));
  const giveUp = setTimeout(() => {
    load.inflight.each(file => {
      file.resetXHR();
      file.xhrLoader?.abort();
      load.nextFile(file, false);
    });
  }, MAP_OPEN_WAIT_MS);
  load.once('complete', () => clearTimeout(giveUp));
}
```

**`BootScene.js`:** delete the backdrop loop, its comment, `bgVariant` and the import it leaves unused. `MAPS` is still used. Fix later comments that say "same as map backdrops" so they stand alone.

**`GameScene.js`:** add `preload() { preloadBackdrop(this, MAPS[this.mapId]); }` after `init`. In `create()`, replace the backdrop block with `this._openBackdrop(map);` and add:

```js
  // Normally loaded in preload(). When that gave up or failed, the level is already
  // playable on the solid colour and the picture joins it if it arrives.
  _openBackdrop(map) {
    const key = backdropKey(map);
    if (this.textures.exists(key)) { this._showBackdrop(map); return; }
    this._applyGrade(map, null);
    this.load.once(`filecomplete-image-${key}`, () => this._showBackdrop(map));
    queueBackdrop(this, map);
    this.load.start();
  }

  _showBackdrop(map) {
    const backdrop = this.add.image(WORLD_WIDTH / 2, WORLD_HEIGHT / 2, backdropKey(map))
      .setDisplaySize(WORLD_WIDTH, WORLD_HEIGHT).setDepth(0);
    this._applyGrade(map, backdrop);
  }
```

**`MapEditorScene.js`:** the same `preload()`, and use `backdropKey(map)` in `create()`. No late fill-in.

**`backgroundAsset.js`:** its comment says the variant is picked "once at boot"; it is now once per map, when the map first opens.

**Tests**
- `src/systems/mapBackdrop.test.js`. Drive a REAL Phaser `LoaderPlugin` if it can be imported under jsdom (as `slowLoadRescue.test.js` does with Phaser's `Set`); otherwise a fake built on that `Set`. Mock the loading bar. Cover: cached queues nothing, attaches no bar and starts no timer; first open queues the right key and URL, attaches the bar and the rescue; file progress reaches `progress`; at `MAP_OPEN_WAIT_MS - 1` still waiting, at the limit the file is aborted and the load completes; a load that finishes first leaves no timer to act later; the variant follows the MAP width (move this test from `BootScene.test.js`); no canvas gives full size.
- `BootScene.test.js`: replace the "one image per map" test with "loads no map backdrop" (assert no key AND no path under `assets/backgrounds/`).
- `src/scenes/GameScene.backdrop.test.js`: `preload` passes the map being opened (use a non-zero id); texture present shows it with no second request; texture missing queues and starts it, shows nothing yet, then shows and grades it on the `filecomplete-image-…` event; the event for another map's key shows nothing.
- `MapEditorScene.test.js`: `preload` passes its map.
- Existing GameScene tests may need `load` on their fakes. Extend the fake; do not weaken a test.

**Mutations to run and revert, each failing a named test:** boot loop restored; limit timer removed; `clearTimeout` removed; cached early return removed; `load.start()` removed; `_applyGrade` dropped from `_showBackdrop`; `preload` using `MAPS[0]`.

**Done when:** `npm run test`, `npm run lint` and `npm run build` all exit 0. Commit `feat: load a map's backdrop when the map opens (#120)`.
