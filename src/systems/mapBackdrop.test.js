// Phaser's own loader, so giving up on a file cannot lean on methods a fake invented.
import LoaderPlugin from 'phaser/src/loader/LoaderPlugin.js';
import 'phaser/src/loader/filetypes/ImageFile.js';
import EventEmitter from 'eventemitter3';
import { preloadBackdrop, loadBackdrop, backdropKey, MAP_OPEN_WAIT_MS } from './mapBackdrop.js';
import { backgroundUrl } from './backgroundAsset.js';
import { BACKGROUND_VARIANTS } from '../data/backgroundAssets.js';
import { MAPS } from '../data/maps.js';

const attached = vi.hoisted(() => []);
vi.mock('../ui/loadingBar.js', () => ({ attachLoadingBar: scene => attached.push(scene) }));
const rescued = vi.hoisted(() => []);
const stopRescue = vi.hoisted(() => vi.fn());
vi.mock('./slowLoadRescue.js', () => ({ rescueSlowLoad: loader => { rescued.push(loader); return stopRescue; } }));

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
      registry: new Map(),
      canvas: canvasWidth ? { getBoundingClientRect: () => ({ width: canvasWidth }) } : undefined,
    },
  };
  scene.sys = {
    game: { config }, settings: { loader: {} }, events: new EventEmitter(),
    cache: {}, textures: textureManager,
  };
  scene.events = scene.sys.events;
  scene.load = new LoaderPlugin(scene);
  // As Phaser does on scene start, so its own shutdown runs before ours.
  scene.events.once('shutdown', scene.load.shutdown, scene.load);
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
  stopRescue.mockClear();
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

  it('after giving up on a map, the next open does not wait for it again', () => {
    const scene = makeScene();
    open(scene);
    vi.advanceTimersByTime(MAP_OPEN_WAIT_MS);
    attached.length = 0;
    const done = open(scene);
    expect(done).toHaveBeenCalledTimes(1);
    expect(attached).toEqual([]);
    // Another map still gets its own chance.
    preloadBackdrop(scene, MAPS[4]);
    expect(attached).toEqual([scene]);
  });

  it('leaving mid-load stops the limit timer', () => {
    const scene = makeScene();
    open(scene);
    scene.events.emit('shutdown');
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('loadBackdrop', () => {
  // GameScene also calls it on its own, for a picture that missed the wait.
  it('puts the request under the slow-load rescue', () => {
    const scene = makeScene();
    loadBackdrop(scene, map);
    expect(rescued).toEqual([scene.load]);
  });

  // The next level reuses this loader: a leftover request would move its bar, or
  // register the same picture twice.
  it('leaving the level drops the request and stops the rescue', () => {
    const scene = makeScene();
    loadBackdrop(scene, map);
    scene.load.start();
    scene.events.emit('shutdown');
    expect(requests[0].abort).toHaveBeenCalledTimes(1);
    expect(requests[0].onload).toBeUndefined();
    expect(stopRescue).toHaveBeenCalledTimes(1);
  });

  // Phaser swaps the request for plain bytes when a rescue copy wins, and the load is
  // not complete until they decode. A throw here would stop the game loop.
  it('leaving while a rescue copy is still decoding does not throw', () => {
    vi.stubGlobal('Image', class { removeAttribute() {} }); // never finishes
    const scene = makeScene();
    loadBackdrop(scene, map);
    scene.load.start();
    const [file] = scene.load.inflight.entries;
    file.resetXHR();
    file.onBase64Load({ response: new Blob(['x']) });
    expect(() => scene.events.emit('shutdown')).not.toThrow();
    expect(stopRescue).toHaveBeenCalledTimes(1);
  });

  it('a finished load leaves nothing behind for the next shutdown', () => {
    const scene = makeScene();
    loadBackdrop(scene, map);
    scene.load.start();
    land(requests[0]);
    expect(scene.textures.exists(backdropKey(map))).toBe(true);
    scene.events.emit('shutdown');
    expect(requests[0].abort).not.toHaveBeenCalled();
    expect(stopRescue).not.toHaveBeenCalled();
  });

  // 1000 CSS px of canvas would need full size; its map share (~784 px) is
  // covered by the half variant (829.5 px) at DPR 1.
  it('picks the backdrop variant by the MAP width, not the wider canvas', () => {
    const scene = makeScene({ canvasWidth: 1000 });
    const dpr = window.devicePixelRatio;
    window.devicePixelRatio = 1;
    loadBackdrop(scene, map);
    window.devicePixelRatio = dpr;
    expect(scene.load.list.entries[0].url).toBe(backgroundUrl(map.backgroundImage, BACKGROUND_VARIANTS[1]));
  });

  it('takes full size when there is no canvas to measure', () => {
    const scene = makeScene();
    loadBackdrop(scene, map);
    expect(scene.load.list.entries[0].url).toBe(backgroundUrl(map.backgroundImage, BACKGROUND_VARIANTS[0]));
  });
});
