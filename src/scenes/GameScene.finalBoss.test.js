import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    Scene: class { constructor(key) { this._key = key; } },
    GameObjects: { Container: class {} },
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
      xpProgress() { return { level: 1, progress: 0, current: 0, needed: 0, atMax: false }; }
      destroy() {}
    },
  };
});
vi.mock('../entities/Enemy.js', () => ({
  Enemy: class {
    constructor(scene, { def, scaleFactor, startX, startY }) {
      Object.assign(this, {
        def, x: startX, y: startY, dead: false, armor: def.armor, reward: def.reward, currentSpeed: def.speed,
        hp: def.hp * scaleFactor, maxHp: def.hp * scaleFactor, statusEffects: { stun: { active: false } },
      });
    }
    update() {}
    enterPhase() {}
    hatch() {}
    hasDeathAnimation() { return true; }
    playDeathAnimation(done) { this.fallen = done; }
    destroy() {}
    takeDamage() { this.dead = true; }
  },
}));
vi.mock('../systems/AmbientBackgroundLayer.js', () => ({
  AmbientBackgroundLayer: class { update() {} destroy() {} },
}));

import { loadShippedDOM, liveScene, startLevel } from './gameSceneHarness.js';
import { ENEMY_DEFS } from '../data/enemies.js';
import { MAP_WAVES } from '../data/waves.js';

const LAST_LIGHT = 9;
const barUp = () => document.getElementById('boss-bar').classList.contains('show');

function lastWave() {
  const scene = liveScene();
  startLevel(scene, { mapId: LAST_LIGHT, heroId: 'rael' });
  scene.waveMgr.currentWave = MAP_WAVES[LAST_LIGHT].length;
  scene.waveMgr.active = true;
  scene.particleSpawner = { spawnDeath: vi.fn(), spawnSteps: vi.fn(), spawnMuzzleFlash: vi.fn(), destroy() {} };
  scene._checkSoldierBlock = () => null;
  Object.assign(scene.hero, { x: -999, y: -999 }); // out of reach, so only the rule under test stops her
  scene._onVictory = vi.fn();
  scene._spawnEnemy({ def: ENEMY_DEFS.overmind, scaleFactor: 2 });
  return { scene, boss: scene.enemies[0] };
}

describe('the final boss in the live level', () => {
  beforeEach(() => { localStorage.clear(); loadShippedDOM(); });

  it('closes Last Light, once, and appears nowhere else', () => {
    const at = Object.values(MAP_WAVES).flatMap((waves, m) => waves.flatMap((w, i) => w.filter(g => g.type === 'overmind').map(g => [m, i, g.count])));
    expect(at).toEqual([[LAST_LIGHT, MAP_WAVES[LAST_LIGHT].length - 1, 1]]);
  });

  it('puts her health bar up when she arrives, and takes it down when the level ends', () => {
    const { scene } = lastWave();
    expect(barUp()).toBe(true);
    scene.shutdown();
    expect(barUp()).toBe(false);
  });

  it('reaching the gate takes every life', () => {
    const { scene, boss } = lastWave();
    expect(scene.economy.lives).toBeGreaterThan(1);
    boss.waypointIndex = scene.pathMgr.path.length - 1;
    scene._updateEnemies(0.016);
    expect(scene.economy.lives).toBe(0);
    expect(scene.over).toBe(true);
  });

  it('stands still while she holds, then walks on', () => {
    const { scene, boss } = lastWave();
    const x = boss.x;
    boss.hold = 1;
    scene._updateEnemies(0.5);
    expect(boss.x).toBe(x);
    boss.hold = 0;
    scene._updateEnemies(0.5);
    expect(boss.x).not.toBe(x);
  });

  it('a brood hatches behind her, scaled like the wave, and pays nothing', () => {
    const { scene, boss } = lastWave();
    boss.waypointIndex = 20;
    ({ x: boss.x, y: boss.y } = scene.pathMgr.path[20]);
    scene.update(0, 16); // builds the hooks
    scene._bossHooks.spawn(boss, { ...ENEMY_DEFS.drone, reward: 0 }, 40);
    const kid = scene.enemies.at(-1);
    expect(kid.maxHp).toBe(ENEMY_DEFS.drone.hp * 2);
    expect(kid.waypointIndex).toBeLessThan(20);
    expect(kid.waypointIndex).toBeGreaterThan(0);
    expect(Math.hypot(kid.x - boss.x, kid.y - boss.y)).toBeGreaterThan(20);
    scene._coinFx = { spawn: vi.fn() };
    scene._addParticle = () => {};
    scene._dealDamage(kid, 9999, true);
    expect(scene._coinFx.spawn).not.toHaveBeenCalled(); // no "+0" floats up
    scene._dealDamage(boss, 9999, true);
    expect(scene._coinFx.spawn).toHaveBeenCalledOnce();
  });

  it('the level is not won until she has finished falling', () => {
    const { scene, boss } = lastWave();
    boss.dead = true;
    scene._updateEnemies(0.016);
    scene._checkWaveComplete();
    expect(scene.enemies).toEqual([]);
    expect(scene._onVictory).not.toHaveBeenCalled();
    boss.fallen();
    scene._checkWaveComplete();
    expect(scene._onVictory).toHaveBeenCalledOnce();
  });

  it('dies with her own effects, not the titan\'s', () => {
    const { scene, boss } = lastWave();
    boss.dead = true;
    scene._updateEnemies(0.016);
    expect(scene.particleSpawner.spawnDeath.mock.calls[0][0]).toBe('overmind');
  });

  it('entering a phase changes her look, shakes the map and gives Rael the line', () => {
    const { scene, boss } = lastWave();
    const shaken = vi.fn();
    scene.events.on('boss-phase', shaken, scene);
    boss.enterPhase = vi.fn();
    boss.hp = boss.maxHp * 0.6;
    scene.update(0, 16);
    expect(boss.enterPhase.mock.calls).toEqual([[1]]);
    expect(shaken).toHaveBeenCalledOnce();
    expect(document.getElementById('boss-bar-line').textContent).toMatch(/Shell's cracked/);
  });
});
