// The map picture loads when the map opens (#120), not at boot.
vi.mock('phaser', () => ({
  default: { Scene: class { constructor() {} }, GameObjects: { Container: class {} }, Math: { Clamp: (v, a, b) => Math.min(b, Math.max(a, v)) } },
}));
vi.mock('../entities/Hero.js', () => ({
  Hero: class { constructor() { this.def = { abilities: {} }; this.level = 1; this.pos = { x: 0, y: 0 }; } destroy() {} },
}));
vi.mock('../entities/Enemy.js', () => ({ Enemy: class {} }));
vi.mock('../systems/AmbientBackgroundLayer.js', () => ({ AmbientBackgroundLayer: class {} }));
vi.mock('../systems/mapBackdrop.js', async (importOriginal) => ({
  ...(await importOriginal()), preloadBackdrop: vi.fn(),
}));

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { liveScene, loadShippedDOM, startLevel } from './gameSceneHarness.js';
import { preloadBackdrop } from '../systems/mapBackdrop.js';
import { MAPS } from '../data/maps.js';

const MAP_ID = 3;
const map = MAPS[MAP_ID];
const key = `bg_map_${map.id}`;

function setup({ cached = false } = {}) {
  const scene = liveScene();
  const images = [];
  const realAdd = scene.add;
  const image = (x, y, k) => {
    if (!k.startsWith('bg_map_')) return realAdd.image(x, y, k);
    const img = { key: k };
    img.setDisplaySize = vi.fn(() => img);
    img.setDepth = vi.fn(() => img);
    images.push(img);
    return img;
  };
  scene.add = new Proxy({}, { get: (_, p) => (p === 'image' ? image : realAdd[p]) });
  scene.textures.exists = k => cached && k === key;
  const grade = vi.spyOn(scene, '_applyGrade');
  return { scene, grade, backdrops: () => images };
}

describe('GameScene map backdrop', () => {
  beforeEach(() => { vi.clearAllMocks(); loadShippedDOM(); localStorage.clear(); });
  afterEach(() => { document.body.replaceChildren(); });

  it('preload loads the map being opened', () => {
    const { scene } = setup();
    scene.init({ mapId: MAP_ID });
    scene.preload();
    expect(preloadBackdrop).toHaveBeenCalledTimes(1);
    expect(preloadBackdrop).toHaveBeenCalledWith(scene, map);
  });

  it('a loaded picture is shown and graded with no second request', () => {
    const { scene, grade, backdrops } = setup({ cached: true });
    startLevel(scene, { mapId: MAP_ID });
    expect(backdrops().map(i => i.key)).toEqual([key]);
    expect(grade).toHaveBeenCalledTimes(1);
    expect(grade).toHaveBeenCalledWith(map, backdrops()[0]);
    expect(scene.load.image).not.toHaveBeenCalled();
    expect(scene.load.start).not.toHaveBeenCalled();
  });

  it('a missing picture is asked for again, then shown and graded when it lands', () => {
    const { scene, grade, backdrops } = setup();
    startLevel(scene, { mapId: MAP_ID });
    expect(scene.load.image).toHaveBeenCalledTimes(1);
    expect(scene.load.image).toHaveBeenCalledWith(key, expect.stringContaining('assets/backgrounds/'));
    expect(scene.load.start).toHaveBeenCalledTimes(1);
    expect(backdrops()).toEqual([]);

    scene.load.emit(`filecomplete-image-${key}`);
    expect(backdrops().map(i => i.key)).toEqual([key]);
    expect(grade).toHaveBeenLastCalledWith(map, backdrops()[0]);
  });

  // It is added after the level is built: at depth 0 it would cover everything
  // already on screen that never set a depth.
  it('draws the picture behind objects created before it landed', () => {
    const { scene, backdrops } = setup();
    startLevel(scene, { mapId: MAP_ID });
    scene.load.emit(`filecomplete-image-${key}`);
    expect(backdrops()[0].setDepth).toHaveBeenCalledTimes(1);
    expect(backdrops()[0].setDepth).toHaveBeenCalledWith(-1);
  });

  it("ignores another map's picture", () => {
    const { scene, backdrops } = setup();
    startLevel(scene, { mapId: MAP_ID });
    scene.load.emit(`filecomplete-image-bg_map_${MAPS[0].id}`);
    expect(backdrops()).toEqual([]);
  });
});
