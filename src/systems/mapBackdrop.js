import { backgroundUrl, pickBackgroundVariant, mapCssWidth } from './backgroundAsset.js';
import { attachLoadingBar } from '../ui/loadingBar.js';
import { rescueSlowLoad } from './slowLoadRescue.js';

// Long enough for the slow-load rescue (starts at 4 s) to fetch one picture. The level
// is playable without it, so a dead network must not keep the player out.
export const MAP_OPEN_WAIT_MS = 10000;

export const backdropKey = map => `bg_map_${map.id}`;

const gaveUpKey = map => `backdropGaveUp_${map.id}`;

// Queues the picture on the scene's loader; the caller starts it.
export function loadBackdrop(scene, map) {
  const { load } = scene;
  const variant = pickBackgroundVariant({
    mapCssWidth: mapCssWidth(scene.game.canvas?.getBoundingClientRect().width),
    dpr: window.devicePixelRatio,
  });
  const stopRescue = rescueSlowLoad(load);
  // Kept by reference: on shutdown the loader has already emptied its own lists.
  let file;
  load.once('addfile', (_key, _type, _loader, added) => { file = added; });
  load.image(backdropKey(map), backgroundUrl(map.backgroundImage, variant));
  // Phaser leaves the request running when a scene shuts down, and the next level
  // reuses this loader: the leftover would move its bar and land in its load.
  const drop = () => {
    stopRescue?.();
    file?.resetXHR();
    file?.xhrLoader?.abort?.(); // plain bytes, not a request, once a rescue copy has won
  };
  scene.events.once('shutdown', drop);
  load.once('complete', () => scene.events.off('shutdown', drop));
}

// Call from preload(): the scene's create() then waits for the picture, up to the limit.
export function preloadBackdrop(scene, map) {
  const { load } = scene;
  const { registry } = scene.game;
  // Once is enough: a retry on a dead network should not cost the wait again.
  if (scene.textures.exists(backdropKey(map)) || registry.get(gaveUpKey(map))) return;
  attachLoadingBar(scene);
  loadBackdrop(scene, map);
  // Phaser's progress counts whole files, so with one file the bar would sit at 0%.
  load.on('fileprogress', (_file, p) => load.emit('progress', p));
  const giveUp = setTimeout(() => {
    registry.set(gaveUpKey(map), true);
    load.inflight?.each(file => {
      file.resetXHR();
      file.xhrLoader?.abort();
      load.nextFile(file, false);
    });
  }, MAP_OPEN_WAIT_MS);
  const clear = () => clearTimeout(giveUp);
  load.once('complete', clear);
  scene.events.once('shutdown', clear);
}
