// Phaser's own loader, so giving up on a file cannot lean on methods a fake invented.
import LoaderPlugin from 'phaser/src/loader/LoaderPlugin.js';
import 'phaser/src/loader/filetypes/ImageFile.js';
import EventEmitter from 'eventemitter3';
import { preloadBackdrop, queueBackdrop, backdropKey, MAP_OPEN_WAIT_MS } from './mapBackdrop.js';
import { backgroundUrl } from './backgroundAsset.js';
import { BACKGROUND_VARIANTS } from '../data/backgroundAssets.js';
import { MAPS } from '../data/maps.js';

const attached = vi.hoisted(() => []);
vi.mock('../ui/loadingBar.js', () => ({ attachLoadingBar: scene => attached.push(scene) }));
const rescued = vi.hoisted(() => []);
vi.mock('./slowLoadRescue.js', () => ({ rescueSlowLoad: loader => rescued.push(loader) }));

const map = MAPS[3];
const requests = [];

class FakeXHR {
  open(_method, url) { this.url = url; }
  send() { requests.push(this); }
  abort = vi.fn();
}
// Decodes at once: the picture itself is not under test.
class FakeImage {
  set src(_) { this.onload(); }
  removeAttribute() {}
}

function makeScene({ cached = false, canvasWidth } = {}) {
  const textures = new Set(cached ? [backdropKey(map)] : []);
  const textureManager = { exists: k => textures.has(k), addImage: k => textures.add(k) };
  const config = {
    loaderMaxParallelDownloads: 32, loaderAsync: true, loaderResponseType: '',
    loaderTimeout: 0, loaderLocalScheme: [], loaderMaxRetries: 0,
  };
  const scene = {
    textures: textureManager,
    game: {
      canvas: canvasWidth ? { getBoundingClientRect: () => ({ width: canvasWidth }) } : undefined,
    },
  };
  scene.sys = {
    game: { config }, settings: { loader: {} }, events: new EventEmitter(),
    cache: {}, textures: textureManager,
  };
  scene.load = new LoaderPlugin(scene);
  return scene;
}

// What SceneManager.bootScene does around preload().
function open(scene) {
  const done = vi.fn();
  preloadBackdrop(scene, map);
  scene.load.once('complete', done);
  scene.load.start();
  return done;
}

const land = xhr => {
  xhr.response = new Blob(['x']);
  xhr.status = 200;
  xhr.readyState = 4;
  xhr.onload({ target: xhr });
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('XMLHttpRequest', FakeXHR);
  vi.stubGlobal('Image', FakeImage);
  URL.createObjectURL = () => 'blob:x';
  URL.revokeObjectURL = () => {};
  requests.length = 0;
  attached.length = 0;
  rescued.length = 0;
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  delete URL.createObjectURL;
  delete URL.revokeObjectURL;
});

describe('preloadBackdrop', () => {
  it('a backdrop already loaded queues nothing, shows no bar and starts no timer', () => {
    const scene = makeScene({ cached: true });
    preloadBackdrop(scene, map);
    expect(scene.load.list.size).toBe(0);
    expect(attached).toEqual([]);
    expect(rescued).toEqual([]);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('a first open requests the map picture, with the bar and the slow-load rescue', () => {
    const scene = makeScene();
    preloadBackdrop(scene, map);
    expect(scene.load.list.entries.map(f => [f.key, f.url]))
      .toEqual([[`bg_map_${map.id}`, backgroundUrl(map.backgroundImage, BACKGROUND_VARIANTS[0])]]);
    expect(attached).toEqual([scene]);
    expect(rescued).toEqual([scene.load]);
  });

  it('the bar follows the bytes of the one file', () => {
    const scene = makeScene();
    open(scene);
    const progress = vi.fn();
    scene.load.on('progress', progress);
    requests[0].onprogress({ lengthComputable: true, loaded: 1, total: 4 });
    expect(progress).toHaveBeenLastCalledWith(0.25);
  });

  it('gives up at the limit: the request is aborted and the level can open', () => {
    const scene = makeScene();
    const done = open(scene);
    vi.advanceTimersByTime(MAP_OPEN_WAIT_MS - 1);
    expect(done).not.toHaveBeenCalled();
    expect(requests[0].abort).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(requests[0].abort).toHaveBeenCalledTimes(1);
    expect(requests[0].onload).toBeUndefined();
    expect(done).toHaveBeenCalledTimes(1);
    expect(scene.textures.exists(backdropKey(map))).toBe(false);
  });

  it('a load that finishes first leaves no timer to act later', () => {
    const scene = makeScene();
    const done = open(scene);
    vi.advanceTimersByTime(MAP_OPEN_WAIT_MS - 1);
    land(requests[0]);
    expect(done).toHaveBeenCalledTimes(1);
    expect(scene.textures.exists(backdropKey(map))).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('a request that fails opens the level at once', () => {
    const scene = makeScene();
    const done = open(scene);
    requests[0].onerror({ target: requests[0] });
    expect(done).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('queueBackdrop', () => {
  // 1000 CSS px of canvas would need full size; its map share (~784 px) is
  // covered by the half variant (829.5 px) at DPR 1.
  it('picks the backdrop variant by the MAP width, not the wider canvas', () => {
    const scene = makeScene({ canvasWidth: 1000 });
    const dpr = window.devicePixelRatio;
    window.devicePixelRatio = 1;
    queueBackdrop(scene, map);
    window.devicePixelRatio = dpr;
    expect(scene.load.list.entries[0].url).toBe(backgroundUrl(map.backgroundImage, BACKGROUND_VARIANTS[1]));
  });

  it('takes full size when there is no canvas to measure', () => {
    const scene = makeScene();
    queueBackdrop(scene, map);
    expect(scene.load.list.entries[0].url).toBe(backgroundUrl(map.backgroundImage, BACKGROUND_VARIANTS[0]));
  });
});
