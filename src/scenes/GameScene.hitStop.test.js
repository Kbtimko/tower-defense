import { describe, it, expect, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    Scene: class { constructor(key) { this._key = key; } },
    GameObjects: { Container: class { constructor(scene, x, y) { this.scene = scene; this.x = x; this.y = y; } add() {} setDepth() { return this; } } },
  },
}));

import GameScene from './GameScene.js';
import { HIT_STOP } from '../data/fx.js';
import { ENEMY_DEFS } from '../data/enemies.js';
import { deathClass } from '../systems/hitFx.js';

const typeOf = (cls) => Object.keys(ENEMY_DEFS).find((t) => deathClass(t) === cls);

function makeScene({ ambient = true, userPaused = false, over = false, won = false, since = HIT_STOP.cooldown } = {}) {
  const s = Object.create(GameScene.prototype);
  s.speed = 1; s.anims = { globalTimeScale: 1 };
  s.over = over; s.won = won; s._userPaused = userPaused;
  s._hitStopTimer = 0; s._sinceHitStop = since;
  s.game = { registry: { get: (k) => (k === 'ambientMotion' ? ambient : undefined) } };
  s.particleSpawner = { spawnDeath: vi.fn() };
  s.tweens = { add: vi.fn() };
  s.time = { paused: false };
  return s;
}
const LARGE = typeOf('large');
const enemy = (type, extra = {}) => ({
  x: 5, y: 6, maxHp: 100, dead: true, destroy: vi.fn(),
  def: { type, color: 0xabcdef }, ...extra,
});

describe('GameScene hit-stop', () => {
  it('a heavy hit starts the timer and resets the cooldown', () => {
    const s = makeScene();
    s._onDamageDealt({ target: enemy(LARGE, { dead: false }), amount: 30 });
    expect(s._hitStopTimer).toBe(HIT_STOP.duration);
    expect(s._sinceHitStop).toBe(0);
  });

  it('even a huge hit on a small enemy never stops the game', () => {
    const s = makeScene();
    s._onDamageDealt({ target: enemy(typeOf('small'), { dead: false }), amount: 99 });
    expect(s._hitStopTimer).toBe(0);
  });

  it('a light hit does not', () => {
    const s = makeScene();
    s._onDamageDealt({ target: enemy(LARGE, { dead: false }), amount: 5 });
    expect(s._hitStopTimer).toBe(0);
  });

  it('respects the cooldown, pause, reduced motion and game over', () => {
    for (const opts of [{ since: 0.1 }, { userPaused: true }, { ambient: false }, { over: true }, { won: true }]) {
      const s = makeScene(opts);
      s._onDamageDealt({ target: enemy(LARGE, { dead: false }), amount: 99 });
      expect(s._hitStopTimer).toBe(0);
    }
  });

  it('ignores targets that are not enemies (hero, soldiers)', () => {
    const s = makeScene();
    s._onDamageDealt({ target: { maxHp: 10, dead: false }, amount: 99 });
    s._onDamageDealt({ target: undefined, amount: 99 });
    expect(s._hitStopTimer).toBe(0);
  });

  it('update skips the simulation by real delta while stopped, then resumes', () => {
    const s = makeScene();
    s._hitStopTimer = 0.05;
    s.speed = 3;
    s.waveMgr = { update: vi.fn() };
    s._ambient = { update: vi.fn() };
    s.update(0, 30);
    expect(s._hitStopTimer).toBeCloseTo(0.02, 6); // 30ms real, not x3
    expect(s.waveMgr.update).not.toHaveBeenCalled();
    expect(s._ambient.update).not.toHaveBeenCalled();
  });

  it('pauses the scene Clock for the stop and resumes it when the stop ends', () => {
    const s = makeScene();
    s.speed = 1;
    s._onDamageDealt({ target: enemy(LARGE, { dead: false }), amount: 30 });
    expect(s.time.paused).toBe(true);
    s.update(0, 30);
    expect(s.time.paused).toBe(true);
    s.update(0, 30); // 60ms total > 50ms duration
    expect(s._hitStopTimer).toBe(0);
    expect(s.time.paused).toBe(false);
  });

  it('game over during a stop un-pauses the Clock', () => {
    const s = makeScene();
    s._onDamageDealt({ target: enemy(LARGE, { dead: false }), amount: 30 });
    s.over = true;
    s.update(0, 16);
    expect(s.time.paused).toBe(false);
    expect(s._hitStopTimer).toBe(0);
  });

  it('shutdown mid-stop leaves no paused Clock for the next level', () => {
    const s = makeScene();
    s._unwireSceneEvents = vi.fn();
    s._onDamageDealt({ target: enemy(LARGE, { dead: false }), amount: 30 });
    try { s.shutdown(); } catch { /* the rest of shutdown needs a full DOM/scene */ }
    expect(s.time.paused).toBe(false);
    expect(s._hitStopTimer).toBe(0);
  });

  it('update advances the cooldown clock by real delta when running', () => {
    const s = makeScene({ since: 0 });
    s.speed = 2;
    s.enemies = [];
    s.waveMgr = { update: vi.fn() };
    s._updateEnemies = s._updateTowers = s._updateProjectiles = s._updateSoldiers = vi.fn();
    s._updateHero = s._updateSentries = s._updateParticles = s._checkWaveComplete = vi.fn();
    s._updateCountdown = vi.fn();
    s._drawPath = s._drawZones = s._drawParticles = vi.fn();
    s._updateTowerLooks = s._drawTierRings = vi.fn();
    s._areaEffects = { update: vi.fn() };
    s.gfx = { clear: vi.fn() };
    s.update(0, 100);
    expect(s._sinceHitStop).toBeCloseTo(0.1, 6);
    expect(s.waveMgr.update).toHaveBeenCalled();
  });
});

describe('GameScene animation speed', () => {
  it('sprites hold their pose through a hit-stop, then carry on at game speed', () => {
    const s = makeScene();
    s.speed = 2;
    s._tryHitStop();
    expect(s.anims.globalTimeScale).toBe(0);
    s._endHitStop();
    expect(s.anims.globalTimeScale).toBe(2);
  });

  it('the speed button speeds up the sprites too', () => {
    const s = makeScene();
    s._renderSpeedButton = vi.fn();
    s._toggleSpeed();
    expect(s.anims.globalTimeScale).toBe(2);
    s._toggleSpeed();
    expect(s.anims.globalTimeScale).toBe(1);
  });
});

describe('GameScene._fadeOutDeadEnemy death effects', () => {
  it('spawns the death FX for a killed enemy with its class and colour', () => {
    const s = makeScene();
    const type = typeOf('small');
    s._fadeOutDeadEnemy(enemy(type));
    expect(s.particleSpawner.spawnDeath).toHaveBeenCalledOnce();
    expect(s.particleSpawner.spawnDeath).toHaveBeenCalledWith('small', 5, 6, 0xabcdef, 1);
  });

  it('never spawns death FX or hit-stops for a leaked enemy, and still fades it', () => {
    const s = makeScene();
    const e = enemy(typeOf('boss'), { leaked: true });
    s._fadeOutDeadEnemy(e);
    expect(s.particleSpawner.spawnDeath).not.toHaveBeenCalled();
    expect(s._hitStopTimer).toBe(0);
    expect(s.tweens.add).toHaveBeenCalledOnce();
  });

  it('a large or boss kill triggers hit-stop; a small kill does not', () => {
    for (const cls of ['large', 'boss']) {
      const s = makeScene();
      s._fadeOutDeadEnemy(enemy(typeOf(cls)));
      expect(s._hitStopTimer).toBe(HIT_STOP.duration);
    }
    const s = makeScene();
    s._fadeOutDeadEnemy(enemy(typeOf('small')));
    expect(s._hitStopTimer).toBe(0);
  });
});

describe('GameScene leak marking', () => {
  const path = [{ x: 0, y: 0 }, { x: 10, y: 0 }];
  const sceneWith = (enemies) => {
    const s = makeScene();
    s.pathMgr = { path };
    s.enemies = enemies;
    s._enemiesOnPath = enemies.length;
    s.hero = null;
    s.placementManager = { getTowers: () => [] };
    s.game.registry.get = () => undefined;
    s.economy = { loseLife: vi.fn() };
    s._updateWaveButton = vi.fn();
    s._fadeOutDeadEnemy = vi.fn();
    return s;
  };
  const walker = (extra) => ({
    x: 10, y: 0, waypointIndex: 1, currentSpeed: 0, dead: false,
    statusEffects: { stun: { active: false } }, update: vi.fn(), def: {}, ...extra,
  });

  it('marks a live enemy that reaches the end as leaked', () => {
    const e = walker({});
    sceneWith([e])._updateEnemies(0.016);
    expect(e.leaked).toBe(true);
    expect(e.dead).toBe(true);
  });

  it('does not mark a tower-killed corpse that reaches the end the same frame', () => {
    const e = walker({ dead: true });
    const s = sceneWith([e]);
    s._updateEnemies(0.016);
    expect(e.leaked).toBeUndefined();
  });

  it('does not cost a life, play the life-lost sound or pulse the HUD for a corpse at the end', () => {
    // Backlog #38: the player already got the kill; the simulator sweeps its
    // dead before moving, so it never charged this life either.
    const e = walker({ dead: true });
    const s = sceneWith([e]);
    const audio = { playSfx: vi.fn(), setCombatActive: vi.fn() };
    s.game.registry.get = (k) => (k === 'audio' ? audio : undefined);
    s._pulseLifeLost = vi.fn();
    s._updateEnemies(0.016);
    expect(s.economy.loseLife).not.toHaveBeenCalled();
    expect(audio.playSfx).not.toHaveBeenCalledWith('life-lost');
    expect(s._pulseLifeLost).not.toHaveBeenCalled();
    expect(s.enemies).toEqual([]); // still swept with the other dead
  });

  it('charges one life when a live enemy and a corpse reach the end together', () => {
    const live = walker({});
    const corpse = walker({ dead: true });
    const s = sceneWith([corpse, live]);
    s._updateEnemies(0.016);
    expect(s.economy.loseLife).toHaveBeenCalledOnce();
    expect(live.leaked).toBe(true);
    expect(corpse.leaked).toBeUndefined();
  });

  it('pulses the lives HUD and the game frame when a life is lost', () => {
    document.body.innerHTML = '<div class="hud-stat"><span id="stat-lives">20</span></div><div id="game"></div>';
    try {
      sceneWith([walker({})])._updateEnemies(0.016);
      expect(document.querySelector('.hud-stat').classList.contains('life-lost-pulse')).toBe(true);
      expect(document.getElementById('game').classList.contains('life-lost-frame')).toBe(true);
    } finally {
      document.body.innerHTML = '';
    }
  });

  it('a leak with no HUD in the DOM still completes the frame', () => {
    document.body.innerHTML = '';
    const s = sceneWith([walker({})]);
    expect(() => s._updateEnemies(0.016)).not.toThrow();
    expect(s.economy.loseLife).toHaveBeenCalledOnce();
  });
});

describe('GameScene damage-dealt wiring', () => {
  it('registers and removes the same handler with the same context', () => {
    const on = vi.fn(); const off = vi.fn();
    const s = Object.create(GameScene.prototype);
    s.events = { on, off };
    s._wireSceneEvents();
    s._unwireSceneEvents();
    const reg = on.mock.calls.find((c) => c[0] === 'damage-dealt');
    const unreg = off.mock.calls.find((c) => c[0] === 'damage-dealt');
    expect(reg).toBeTruthy();
    expect(unreg).toEqual(reg);
  });
});
