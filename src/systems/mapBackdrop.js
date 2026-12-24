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
