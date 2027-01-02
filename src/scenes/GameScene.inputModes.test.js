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

vi.mock('../entities/Projectile.js', () => ({
  Projectile: class { constructor(scene, opts) { Object.assign(this, opts); } },
}));

import { describe, it, expect, vi, beforeEach } from 'vitest';
import GameScene from './GameScene.js';
import { WaveCountdown } from '../systems/waveCountdown.js';

function setupDOM() {
  document.body.replaceChildren();
  const cancel = document.createElement('button');
  cancel.id = 'cancel-btn';
  cancel.hidden = true;
  document.body.appendChild(cancel);
  for (const type of ['archer', 'cannon']) {
    const b = document.createElement('button');
    b.className = 'tower-btn'; b.dataset.type = type;
    document.body.appendChild(b);
  }
}

const cancelShown = () => !document.getElementById('cancel-btn').hidden;

function makeScene(overrides = {}) {
  const scene = Object.create(GameScene.prototype);
  Object.assign(scene, {
    _countdown: new WaveCountdown(),
    aimMode: false,
    _aimSlot: null,
    repositionMode: false,
    repositioningBarracks: null,
    selectedType: null,
    selectedTower: null,
    game: { events: { emit: vi.fn(), on: vi.fn(), off: vi.fn() } },
    hero: {
      dead: false, level: 5, _timers: { w: 0 },
      def: { abilities: { w: { aim: true } }, stats: { abilityUnlockLevels: { w: 1 } } },
      fireAbility: vi.fn(() => null),
      moveToProgress: vi.fn(),
    },
    placementManager: {
      getTowers: () => [],
      getNearestSlot: () => null,
      placeTower: vi.fn(() => ({ type: 'archer' })),
      getZones: () => [],
    },
    inspector: { inspectableAt: () => null, tryClickInspect: vi.fn(() => true) },
    pathMgr: { isOnPath: () => true, getNearestPathProgress: () => 0.5, getPathPoints: () => [] },
    _closeRadial: vi.fn(),
    _openRing: vi.fn(),
    _repaintStaticLayers: vi.fn(),
    _redrawZones: vi.fn(),
    _playTowerPop: vi.fn(),
    _drawTierRings: vi.fn(),
    _toast: vi.fn(),
  }, overrides);
  return scene;
}

const btn = (type) => document.querySelector(`.tower-btn[data-type="${type}"]`);

describe('Cancel button follows the active mode', () => {
  beforeEach(setupDOM);

  it('shows when a tower type is armed and hides when it is toggled off', () => {
    const s = makeScene();
    s._selectTowerType('archer', btn('archer'));
    expect(cancelShown()).toBe(true);
    s._selectTowerType('archer', btn('archer'));
    expect(cancelShown()).toBe(false);
  });

  it('shows on aim entry and hides once the aimed ability fires', () => {
    const s = makeScene();
    s._onAbility({ slot: 'w' });
    expect(cancelShown()).toBe(true);
    s._triggerAimAbility(10, 10);
    expect(cancelShown()).toBe(false);
  });

  it('shows on reposition entry and hides when a tap cancels it', () => {
    const s = makeScene({ selectedTower: { type: 'barracks' } });
    s._startReposition();
    expect(cancelShown()).toBe(true);
    s._onTap(400, 300); // no free slot within 60px -> silent cancel, as today
    expect(cancelShown()).toBe(false);
  });

  // C2: unlike reposition, a rally miss keeps the mode for an easy retry.
  it('shows on rally entry and stays up after a miss', () => {
    const barracks = { type: 'barracks', x: 500, y: 100, range: 130, soldierPathProgress: 0.5, setRallyPoint: vi.fn() };
    const s = makeScene({
      selectedTower: barracks,
      enemies: [],
      placementManager: { getTowers: () => [barracks], getNearestSlot: () => null, getZones: () => [] },
      pathMgr: {
        isOnPath: () => true, getPathPoints: () => [{ x: 0, y: 0 }, { x: 1000, y: 0 }],
        getNearestPathProgress: (x) => Math.min(1, Math.max(0, x / 1000)),
      },
    });
    s._startRally();
    expect(cancelShown()).toBe(true);
    s._onTap(500, 300); // 300px off the road
    expect(s._toast).toHaveBeenLastCalledWith('Rally on the road');
    expect(cancelShown()).toBe(true);
    s._onTap(450, 0);
    // The live enemy list itself, so engaged soldiers get their disengage window.
    expect(barracks.setRallyPoint).toHaveBeenCalledWith(0.45, s.enemies);
    expect(barracks.setRallyPoint.mock.calls[0][1]).toBe(s.enemies);
    expect(cancelShown()).toBe(false);
  });

  // One pick, one tower: left armed, a second press of the same button read as
  // "switch it off", and a hero move beside a bay would have bought a tower.
  it('hides after a placement: the pick is spent', () => {
    const s = makeScene({
      placementManager: {
        getTowers: () => [],
        getNearestSlot: () => ({ slotIndex: 0, x: 400, y: 300 }),
        placeTower: vi.fn(() => ({ type: 'archer' })),
        getZones: () => [],
      },
    });
    s._selectTowerType('archer', btn('archer'));
    s._onTap(400, 300);
    expect(s.placementManager.placeTower).toHaveBeenCalledTimes(1);
    expect(s.selectedType).toBeNull();
    expect(document.querySelectorAll('.tower-btn.selected').length).toBe(0);
    expect(cancelShown()).toBe(false);
  });

  it('stays armed when the tower cannot be paid for', () => {
    const s = makeScene({
      placementManager: {
        getTowers: () => [],
        getNearestSlot: () => ({ slotIndex: 0, x: 400, y: 300 }),
        placeTower: vi.fn(() => null),
        getZones: () => [],
      },
    });
    s._selectTowerType('archer', btn('archer'));
    s._onTap(400, 300);
    expect(s._toast).toHaveBeenCalledWith('Not enough gold!');
    expect(s.selectedType).toBe('archer');
    expect(cancelShown()).toBe(true);
  });

  it('hides when a build tap lands on no slot', () => {
    const s = makeScene();
    s._selectTowerType('archer', btn('archer'));
    s._onTap(400, 300);
    expect(cancelShown()).toBe(false);
  });

  it('hides when tapping a tower clears the build to open its ring', () => {
    const tower = { x: 400, y: 300 };
    const s = makeScene({
      placementManager: { getTowers: () => [tower], getNearestSlot: () => null, getZones: () => [] },
    });
    s._selectTowerType('archer', btn('archer'));
    s._onTap(400, 300);
    expect(s._openRing).toHaveBeenCalledWith(tower);
    expect(cancelShown()).toBe(false);
  });
});

describe('_cancelMode', () => {
  beforeEach(setupDOM);

  it('clears build, aim and reposition, the tower highlight and the button', () => {
    const s = makeScene();
    s._selectTowerType('archer', btn('archer'));
    s.aimMode = true; s._aimSlot = 'w';
    s.repositionMode = true; s.repositioningBarracks = {};
    s._cancelMode();
    expect(s.selectedType).toBeNull();
    expect(s.aimMode).toBe(false);
    expect(s._aimSlot).toBeNull();
    expect(s.repositionMode).toBe(false);
    expect(s.repositioningBarracks).toBeNull();
    expect(document.querySelectorAll('.tower-btn.selected').length).toBe(0);
    expect(cancelShown()).toBe(false);
  });

  it('clears rally mode', () => {
    const s = makeScene();
    s.rallyMode = true; s.rallyBarracks = {};
    s._cancelMode();
    expect(s.rallyMode).toBe(false);
    expect(s.rallyBarracks).toBeNull();
    expect(cancelShown()).toBe(false);
  });

  it('tells the HUD the aim ended, and fires no ability', () => {
    const s = makeScene();
    s._onAbility({ slot: 'w' });
    s._cancelMode();
    expect(s.game.events.emit).toHaveBeenCalledWith('hero:aim-cancel');
    expect(s.hero.fireAbility).not.toHaveBeenCalled();
  });

  it('does not announce an aim cancel when nothing was being aimed', () => {
    const s = makeScene();
    s._selectTowerType('archer', btn('archer'));
    s._cancelMode();
    expect(s.game.events.emit).not.toHaveBeenCalledWith('hero:aim-cancel');
  });

  it('the Cancel button click cancels the mode', () => {
    const s = makeScene();
    // _bindDOMEvents wires every HUD control; only the cancel button matters here.
    s._bindCancelButton();
    s._selectTowerType('archer', btn('archer'));
    document.getElementById('cancel-btn').click();
    expect(s.selectedType).toBeNull();
  });
});

describe('ui:cancel (Escape)', () => {
  beforeEach(setupDOM);

  it('cancels an active mode', () => {
    const s = makeScene();
    s._onAbility({ slot: 'w' });
    s._onUiCancel();
    expect(s.aimMode).toBe(false);
    expect(s.game.events.emit).toHaveBeenCalledWith('hero:aim-cancel');
  });

  it('is a no-op with no mode, leaving Escape to the inspector and overlays', () => {
    const s = makeScene();
    const spy = vi.spyOn(s, '_cancelMode');
    s._onUiCancel();
    expect(spy).not.toHaveBeenCalled();
  });
});

describe('_onTap inspect step', () => {
  beforeEach(setupDOM);

  it('pins through tryClickInspect and does not move the hero', () => {
    const target = { kind: 'enemy', target: {} };
    const s = makeScene({ inspector: { inspectableAt: () => target, tryClickInspect: vi.fn(() => true) } });
    s._onTap(400, 300);
    expect(s.inspector.tryClickInspect).toHaveBeenCalledWith(400, 300);
    expect(s._closeRadial).toHaveBeenCalled();
    expect(s.hero.moveToProgress).not.toHaveBeenCalled();
  });

  it('never calls the pinning tryClickInspect when nothing is inspectable', () => {
    const s = makeScene();
    s._onTap(400, 300);
    expect(s.inspector.tryClickInspect).not.toHaveBeenCalled();
    expect(s.hero.moveToProgress).toHaveBeenCalledWith(0.5);
  });

  it('a dead hero ignores a path tap but still closes the radial', () => {
    const s = makeScene();
    s.hero.dead = true;
    s._onTap(400, 300);
    expect(s._closeRadial).toHaveBeenCalled();
    expect(s.hero.moveToProgress).not.toHaveBeenCalled();
    expect(s._toast).not.toHaveBeenCalled();
  });

  it('an off-path tap toasts instead of moving', () => {
    const s = makeScene({ pathMgr: { isOnPath: () => false, getNearestPathProgress: () => 0 } });
    s._onTap(400, 300);
    expect(s._toast).toHaveBeenCalledWith('Hero can only move along the path');
    expect(s.hero.moveToProgress).not.toHaveBeenCalled();
  });

  it('an armed aim fires at the tap point ahead of a tower under it', () => {
    const s = makeScene({
      placementManager: { getTowers: () => [{ x: 400, y: 300 }], getNearestSlot: () => null, getZones: () => [] },
    });
    s._onAbility({ slot: 'w' });
    s._onTap(400, 300);
    expect(s.hero.fireAbility).toHaveBeenCalledWith('w', { x: 400, y: 300 });
    expect(s._openRing).not.toHaveBeenCalled();
  });
});

describe('Cancel button at level end', () => {
  beforeEach(() => {
    setupDOM();
    for (const id of ['msg-title', 'msg-body', 'msg-btn', 'msg-cancel-btn', 'exit-btn', 'pause-btn', 'game-msg']) {
      document.body.appendChild(Object.assign(document.createElement('div'), { id }));
    }
  });

  it('is hidden once the level is lost or won, even with a mode armed', () => {
    for (const flag of ['over', 'won']) {
      const s = makeScene();
      s._selectTowerType('archer', btn('archer'));
      expect(cancelShown()).toBe(true);
      s[flag] = true;
      s._syncCancelButton();
      expect(cancelShown()).toBe(false);
    }
  });

  it('defeat hides it without waiting for another mode change', () => {
    const s = makeScene({
      over: false,
      game: { events: { emit: vi.fn() }, registry: { get: () => null } },
      waveMgr: { currentWave: 3 },
      _commitStats: vi.fn(),
      // The results screen has its own tests; this pins the cancel button only.
      _showResults: vi.fn(),
    });
    s._selectTowerType('archer', btn('archer'));
    s._onDefeat();
    expect(cancelShown()).toBe(false);
  });

  it('victory hides it without waiting for another mode change', () => {
    const s = makeScene({
      won: false, mapId: 0, kills: 0,
      game: { events: { emit: vi.fn() }, registry: { get: () => null } },
      economy: { lives: 20 },
      saveMgr: {
        getStars: () => 0, setStars: vi.fn(), hasSeenBeat: () => true, markBeatSeen: vi.fn(),
        recordRun: vi.fn(() => ({ newBest: { livesLost: false, time: false } })),
      },
      _commitStats: vi.fn(),
      _showResults: vi.fn(),
    });
    s._selectTowerType('archer', btn('archer'));
    s._onVictory();
    expect(cancelShown()).toBe(false);
  });
});

describe('tap hit radii are pinned', () => {
  beforeEach(setupDOM);

  const towerScene = (tx, ty) => {
    const getNearestSlot = vi.fn(() => null);
    const isOnPath = vi.fn(() => false);
    const s = makeScene({
      placementManager: { getTowers: () => [{ x: tx, y: ty }], getNearestSlot, getZones: () => [] },
      pathMgr: { isOnPath, getNearestPathProgress: () => 0, getPathPoints: () => [] },
    });
    return { s, getNearestSlot, isOnPath };
  };

  it('a tower 21px away is hit, 23px away is a miss', () => {
    expect(towerScene(121, 100).s._tapHits(100, 100).tower).not.toBeNull();
    expect(towerScene(123, 100).s._tapHits(100, 100).tower).toBeNull();
  });

  it('asks for a free slot within 22px and the path within 40px', () => {
    const { s, getNearestSlot, isOnPath } = towerScene(900, 900);
    s._tapHits(100, 100);
    expect(getNearestSlot).toHaveBeenCalledWith(100, 100, 22, true);
    expect(isOnPath).toHaveBeenCalledWith(100, 100, 40);
  });

  it('an armed build takes the bay its preview snaps to, within 60px', () => {
    const { s, getNearestSlot } = towerScene(900, 900);
    s.selectedType = 'archer';
    s._tapHits(100, 100);
    expect(getNearestSlot).toHaveBeenCalledWith(100, 100, 60, true);
  });

  it('reposition snaps to a free slot within 60px', () => {
    const { s, getNearestSlot } = towerScene(900, 900);
    s.repositionMode = true;
    s.repositioningBarracks = { zoneIndex: 0, setPosition: vi.fn() };
    s._repositionTo(100, 100);
    expect(getNearestSlot).toHaveBeenCalledWith(100, 100, 60, true);
  });
});

describe('openRing honours clearBuild', () => {
  beforeEach(setupDOM);

  it('clears the armed build and highlight even when the ring opener does not', () => {
    const s = makeScene();
    s._selectTowerType('archer', btn('archer'));
    s._runTapAction({ type: 'openRing', tower: {}, clearBuild: true }, 0, 0, {});
    expect(s.selectedType).toBeNull();
    expect(document.querySelectorAll('.tower-btn.selected').length).toBe(0);
  });

  it('leaves the build armed when clearBuild is absent', () => {
    const s = makeScene();
    s._selectTowerType('archer', btn('archer'));
    s._runTapAction({ type: 'openRing', tower: {} }, 0, 0, {});
    expect(s.selectedType).toBe('archer');
  });
});

describe('shutdown mid-mode', () => {
  beforeEach(setupDOM);

  it('cancels an armed aim so the HUD drops the crosshair and outline', () => {
    const s = makeScene();
    s._onAbility({ slot: 'w' });
    s.game.events.emit.mockClear();
    try { s.shutdown(); } catch { /* the rest of shutdown needs a full scene */ }
    expect(s.aimMode).toBe(false);
    expect(s.game.events.emit).toHaveBeenCalledWith('hero:aim-cancel');
  });

  it('is safe with nothing armed', () => {
    const s = makeScene();
    try { s.shutdown(); } catch { /* as above */ }
    expect(s.game.events.emit).not.toHaveBeenCalledWith('hero:aim-cancel');
  });
});
