import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    Scene: class { constructor(key) { this._key = key; } },
    GameObjects: {
      Container: class {
        constructor(scene, x, y) { this.scene = scene; this.x = x; this.y = y; }
        add() {}
        setDepth() { return this; }
      },
    },
  },
}));
vi.mock('../entities/Hero.js', async () => {
  const { HEROES } = await import('../data/heroes.js');
  return {
    Hero: class {
      constructor(scene, { x, y, heroId }) {
        Object.assign(this, { x, y, heroId, def: HEROES[heroId], level: 1, dead: false });
      }
      update() {}
      destroy() {}
    },
  };
});
vi.mock('../entities/Enemy.js', () => ({
  Enemy: class { constructor(scene, opts) { Object.assign(this, opts, { dead: false }); } },
}));
vi.mock('../systems/AmbientBackgroundLayer.js', () => ({
  AmbientBackgroundLayer: class { update() {} destroy() {} },
}));

import { loadShippedDOM, liveScene, startLevel } from './gameSceneHarness.js';

// Map 0 has a story beat at wave 3: wave 3 has just been sent, and its last enemy is gone.
function waveThreeJustCleared() {
  const scene = liveScene();
  startLevel(scene, { mapId: 0, heroId: 'rael' });
  scene.waveMgr.currentWave = 3;
  scene.waveMgr.active = true;
  scene.enemies = [];
  return scene;
}
const bannerUp = () => document.getElementById('story-banner').classList.contains('visible');

describe('_checkWaveComplete once the game is over (#92)', () => {
  beforeEach(() => {
    localStorage.clear();
    loadShippedDOM();
  });

  it('control: a clear while playing pays the bonus, holds the countdown and shows the beat', () => {
    const scene = waveThreeJustCleared();
    const gold = scene.economy.gold;
    scene._checkWaveComplete();
    expect(scene.economy.gold).toBeGreaterThan(gold);
    expect(scene._countdown.held).toBe(true);
    expect(bannerUp()).toBe(true);
  });

  it('a clear on the frame the game was lost pays nothing and shows nothing', () => {
    const scene = waveThreeJustCleared();
    scene.economy.lives = 1;
    scene.economy.loseLife();
    expect(scene.over).toBe(true);
    const gold = scene.economy.gold;
    scene._checkWaveComplete();
    expect(scene.economy.gold).toBe(gold);
    expect(scene._countdown.held).toBe(false);
    expect(bannerUp()).toBe(false);
  });

  it('a clear after the game was won does nothing either', () => {
    const scene = waveThreeJustCleared();
    scene.won = true;
    const gold = scene.economy.gold;
    scene._checkWaveComplete();
    expect(scene.economy.gold).toBe(gold);
    expect(bannerUp()).toBe(false);
  });
});
