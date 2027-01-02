// Codex reachability from inside a level: the pause handshake mirrors the
// exit-confirm dialog's existing rule (GameScene._showConfirmExit /
// msg-cancel-btn) — opening pauses a running game, but never overrides a
// deliberate player pause, and closing resumes ONLY if the player hadn't
// paused on their own. Reading a stat block must never cost lives.
//
// These tests drive the REAL GameScene.prototype._openCodex, _onPauseToggle
// and shutdown against a REAL CodexOverlay and real DOM — not a local
// replica of the handshake — the same approach GameScene.wavePreview.test.js
// uses for the wave-preview wiring.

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

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import GameScene from './GameScene.js';
import { CodexOverlay } from '../ui/CodexOverlay.js';
import { loadShippedDOM, liveScene, startLevel } from './gameSceneHarness.js';

function el(tag, attrs, parent) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'display') node.style.display = v;
    else node[k] = v;
  }
  (parent || document.body).appendChild(node);
  return node;
}

// Mirrors GameScene.shutdown.test.js's setupDOM (shutdown() unconditionally
// touches all of these ids), plus #open-codex and the #codex-overlay markup
// whose refs CodexOverlay's constructor caches — see index.html's
// #codex-overlay block.
function setupDOM() {
  document.body.textContent = '';
  el('div', { id: 'hud-layer', display: 'block' });
  el('button', { id: 'open-codex' });
  const gameMsg = el('div', { id: 'game-msg', display: 'block' });
  el('button', { id: 'msg-btn' }, gameMsg);
  el('button', { id: 'msg-cancel-btn' }, gameMsg);
  el('div', { id: 'paused-overlay', className: 'shown' });
  const bar = el('div', { id: 'rail-right' });
  el('button', { className: 'tower-btn' }, bar);
  el('button', { id: 'exit-btn' }, bar);
  el('button', { id: 'wave-btn' }, bar);
  el('button', { id: 'speed-btn' });
  el('button', { id: 'pause-btn' });
  el('button', { id: 'story-dismiss' });

  const codex  = el('div', { id: 'codex-overlay', display: 'none' });
  const inner  = el('div', {}, codex);
  const header = el('div', {}, inner);
  const tabs   = el('div', { id: 'codex-tabs' }, header);
  for (const tab of ['towers', 'heroes', 'enemies']) {
    const btn = el('button', { className: 'codex-tab' }, tabs);
    btn.dataset.tab = tab;
  }
  el('button', { id: 'codex-close' }, header);
  const body = el('div', {}, inner);
  el('div', { id: 'codex-list' },   body);
  el('div', { id: 'codex-detail' }, body);
}

function makeScene({ over = false, won = false, userPaused = false } = {}) {
  const scene = Object.create(GameScene.prototype);
  scene.over = over;
  scene.won  = won;
  scene._userPaused = userPaused;
  // Stateful like Phaser, which warns when a PAUSED scene is paused again.
  let paused = userPaused;
  scene.scene = {
    pause: vi.fn(() => { paused = true; }),
    resume: vi.fn(() => { paused = false; }),
    isPaused: () => paused,
  };
  // No 'save' registered — buildCatalog(progressFromSave(null)) must still
  // work, same tolerance already covered in codexCatalog's own tests.
  scene.game  = { registry: { get: () => null } };
  return scene;
}

describe('GameScene._openCodex pause handshake', () => {
  beforeEach(setupDOM);

  it('pauses a running game on open and resumes it on close', () => {
    const scene = makeScene();
    scene._openCodex();

    expect(scene.scene.pause).toHaveBeenCalledOnce();
    expect(document.getElementById('codex-overlay').style.display).toBe('flex');

    document.getElementById('codex-close').click();

    expect(scene.scene.resume).toHaveBeenCalledOnce();
    expect(document.getElementById('codex-overlay').style.display).toBe('none');
  });

  it('changes nothing when the player had already paused, and stays paused on close', () => {
    const scene = makeScene({ userPaused: true });
    scene._openCodex();

    expect(scene.scene.pause).not.toHaveBeenCalled();

    document.getElementById('codex-close').click();

    expect(scene.scene.resume).not.toHaveBeenCalled();
  });

  it('stays paused on close when the player pauses behind the overlay after opening it', () => {
    const scene = makeScene();
    scene._openCodex(); // running -> pauses
    expect(scene.scene.pause).toHaveBeenCalledOnce();

    // Player hits Pause while the codex is open.
    scene._onPauseToggle();
    expect(scene._userPaused).toBe(true);

    document.getElementById('codex-close').click();

    expect(scene.scene.resume).not.toHaveBeenCalled();
  });

  it('does not open when the level is already over', () => {
    const scene = makeScene({ over: true });
    scene._openCodex();

    expect(scene.scene.pause).not.toHaveBeenCalled();
    expect(document.getElementById('codex-overlay').style.display).toBe('none');
  });

  it('does not open when the level has already been won', () => {
    const scene = makeScene({ won: true });
    scene._openCodex();

    expect(scene.scene.pause).not.toHaveBeenCalled();
    expect(document.getElementById('codex-overlay').style.display).toBe('none');
  });

  it('closes and resumes via the Escape key, not just the close button', () => {
    const scene = makeScene();
    scene._openCodex();

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));

    expect(scene.scene.resume).toHaveBeenCalledOnce();
    expect(document.getElementById('codex-overlay').style.display).toBe('none');
  });

  it('closes and resumes via a backdrop click', () => {
    const scene = makeScene();
    scene._openCodex();

    // Dispatched directly on the overlay element itself (not a descendant),
    // matching CodexOverlay's `e.target === this._overlay` backdrop check.
    document.getElementById('codex-overlay').dispatchEvent(new MouseEvent('click', { bubbles: true }));

    expect(scene.scene.resume).toHaveBeenCalledOnce();
    expect(document.getElementById('codex-overlay').style.display).toBe('none');
  });

  it('does not double-pause or confuse the resume path when opened twice in a row', () => {
    const scene = makeScene();
    scene._openCodex();
    scene._openCodex();

    document.getElementById('codex-close').click();

    // Exactly one resume on close — the second open must not have left a
    // second onClose closure racing the first, or the game double-resumes.
    expect(scene.scene.resume).toHaveBeenCalledOnce();
    expect(document.getElementById('codex-overlay').style.display).toBe('none');
  });
});

describe('GameScene shutdown — codex teardown', () => {
  beforeEach(setupDOM);

  it('closes and dereferences the codex overlay on shutdown', () => {
    const scene = makeScene();
    scene.inspector = null;
    scene.events    = { off() {} };
    scene.game      = { events: { off() {}, emit() {} }, registry: { get: () => null } };
    scene._onAbility  = () => {};
    scene._sentries   = [];
    scene._spawnEnemy = () => {};
    scene._updateHUD  = () => {};
    scene._onDefeat   = () => {};

    scene._openCodex();
    expect(document.getElementById('codex-overlay').style.display).toBe('flex');

    scene.shutdown();

    expect(scene._codexOverlay).toBeNull();
    expect(document.getElementById('codex-overlay').style.display).toBe('none');
  });

  it('removes the open-codex listener by replacing the node', () => {
    const scene = makeScene();
    scene.inspector = null;
    scene.events    = { off() {} };
    scene.game      = { events: { off() {}, emit() {} }, registry: { get: () => null } };
    scene._onAbility  = () => {};
    scene._sentries   = [];
    scene._spawnEnemy = () => {};
    scene._updateHUD  = () => {};
    scene._onDefeat   = () => {};

    const oldBtn = document.getElementById('open-codex');
    const spy = vi.fn();
    oldBtn.addEventListener('click', spy);

    scene.shutdown();

    const newBtn = document.getElementById('open-codex');
    expect(newBtn).not.toBe(oldBtn);
    newBtn.click();
    expect(spy).not.toHaveBeenCalled();
  });
});

// #127: the real create/shutdown and the shipped markup, as for Settings (#126).
describe('GameScene Codex during a level (#127)', () => {
  const $ = (id) => document.getElementById(id);
  const panel = () => $('codex-overlay').style.display;
  let scene, live;

  beforeEach(() => {
    loadShippedDOM();
    scene = liveScene();
    let paused = false;
    Object.assign(scene.scene, {
      pause: vi.fn(() => { paused = true; }),
      resume: vi.fn(() => { paused = false; }),
      isPaused: () => paused,
    });
    startLevel(scene, { mapId: 0, heroId: 'rael' });
    live = true;
    // The briefing covers the HUD until dismissed, and takes Escape while up.
    scene._storyDialog.close();
  });

  afterEach(() => { if (live) scene.shutdown(); });

  const leave = () => { scene.shutdown(); live = false; };

  it('the panel sits outside the HUD it makes inert', () => {
    expect($('hud-layer').contains($('codex-overlay'))).toBe(false);
  });

  it('holds the HUD inert and focuses the panel while open', () => {
    $('open-codex').click();

    expect($('hud-layer').hasAttribute('inert')).toBe(true);
    expect(document.activeElement).toBe($('codex-overlay-inner'));
  });

  // #game-msg sits outside the HUD: Enter on its Cancel would resume behind the panel.
  const CLOSERS = [
    ['the close button', () => $('codex-close').click()],
    ['Escape', () => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))],
    ['the backdrop', () => $('codex-overlay').click()],
    ['leaving the level', () => leave()],
  ];

  it.each(CLOSERS)('keeps the abandon question inert until %s closes it', (_name, shut) => {
    scene._showConfirmExit();
    $('open-codex').click();
    expect($('hud-layer').hasAttribute('inert')).toBe(true);
    expect($('game-msg').hasAttribute('inert')).toBe(true);

    shut();

    expect(panel()).toBe('none');
    expect($('hud-layer').hasAttribute('inert')).toBe(false);
    expect($('game-msg').hasAttribute('inert')).toBe(false);
  });

  it('touches neither the HUD nor the question when opened outside a level', () => {
    new CodexOverlay().open(null);

    expect($('hud-layer').hasAttribute('inert')).toBe(false);
    expect($('game-msg').hasAttribute('inert')).toBe(false);
  });

  it('does not pause again or resume under the "Abandon level?" question', () => {
    scene._showConfirmExit();
    scene.scene.pause.mockClear();

    scene._openCodex();
    $('codex-close').click();

    expect(scene.scene.pause).not.toHaveBeenCalled();
    expect(scene.scene.resume).not.toHaveBeenCalled();
  });

  it('leaves a level the player paused paused, without pausing it again', () => {
    scene._onPauseToggle();
    scene.scene.pause.mockClear();

    scene._openCodex();
    $('codex-close').click();

    expect(scene.scene.pause).not.toHaveBeenCalled();
    expect(scene.scene.resume).not.toHaveBeenCalled();
  });

  it('stays paused when auto-pause fires while it is open', () => {
    scene._openCodex();
    scene._onPauseToggle();

    $('codex-close').click();

    expect(scene.scene.resume).not.toHaveBeenCalled();
  });

  // isPaused() stays false until Phaser processes the queued pause.
  it('a second press changes nothing', () => {
    scene.scene.isPaused = () => false;
    scene._openCodex();
    scene._openCodex();

    $('codex-close').click();

    expect(scene.scene.pause).toHaveBeenCalledOnce();
    expect(scene.scene.resume).toHaveBeenCalledOnce();
  });

  it('closes the radial menu before opening', () => {
    const close = vi.spyOn(scene, '_closeRadial').mockImplementation(() => {
      expect(panel()).not.toBe('flex');
    });
    scene._openCodex();

    expect(close).toHaveBeenCalledOnce();
    expect(panel()).toBe('flex');
    close.mockRestore();
  });

  it('dismisses the pinned inspector and hides the hover peek', () => {
    const enemy = {
      x: 100, y: 100, hp: 5, maxHp: 10, dead: false, statusEffects: {},
      def: { name: 'Drone', type: 'drone', radius: 10, speed: 1, armor: 0, reward: 1 },
    };
    scene.enemies.push(enemy);
    scene.inspector.pin({ kind: 'enemy', target: enemy });
    scene.inspector.peekHit({ kind: 'enemy', target: enemy });
    expect($('enemy-inspector').style.display).toBe('block');
    expect($('inspect-peek').style.display).not.toBe('none');

    scene._openCodex();

    expect(scene.inspector.pinned).toBeNull();
    expect($('enemy-inspector').style.display).toBe('none');
    expect($('inspect-peek').style.display).toBe('none');
  });

  it('opens in a scene with no inspector', () => {
    scene.inspector.destroy();
    scene.inspector = null;

    scene._openCodex();

    expect(panel()).toBe('flex');
  });

  it.each(['over', 'won'])('does nothing once the level is %s', (flag) => {
    scene[flag] = true;
    scene._openCodex();

    expect(panel()).not.toBe('flex');
    expect(scene.scene.pause).not.toHaveBeenCalled();
  });

  it('shutdown with it open does not resume and leaves the HUD usable', () => {
    scene._openCodex();

    leave();

    expect(panel()).toBe('none');
    expect(scene.scene.resume).not.toHaveBeenCalled();
    expect($('hud-layer').hasAttribute('inert')).toBe(false);
  });
});

// #129: the cards stack above #game-msg, so an open one covers the question.
describe('_showConfirmExit and the info cards', () => {
  const $ = (id) => document.getElementById(id);
  const shown = (id) => $(id).style.display;
  const enemy = () => ({
    x: 100, y: 100, hp: 5, maxHp: 10, dead: false, statusEffects: {},
    def: { name: 'Drone', type: 'drone', radius: 10, speed: 1, armor: 0, reward: 1 },
  });
  let scene;

  beforeEach(() => {
    loadShippedDOM();
    scene = liveScene();
    startLevel(scene, { mapId: 0, heroId: 'rael' });
    scene._storyDialog.close();
  });

  afterEach(() => { scene.shutdown(); });

  const pinEnemy = () => {
    const target = enemy();
    scene.enemies.push(target);
    scene.inspector.pin({ kind: 'enemy', target });
    return target;
  };

  it('closes a pinned enemy card and its peek', () => {
    const target = pinEnemy();
    scene.inspector.peekHit({ kind: 'enemy', target });
    expect(shown('enemy-inspector')).toBe('block');
    expect(shown('inspect-peek')).toBe('block');

    scene._showConfirmExit();

    expect(scene.inspector.pinned).toBeNull();
    expect(shown('enemy-inspector')).toBe('none');
    expect(shown('inspect-peek')).toBe('none');
    expect(shown('game-msg')).toBe('block');
  });

  it('closes a pinned hero card', () => {
    scene.inspector.pin({ kind: 'hero', target: scene.hero });
    expect(shown('hero-inspector')).toBe('block');

    scene._showConfirmExit();

    expect(shown('hero-inspector')).toBe('none');
  });

  it('closes a tower card', () => {
    const tower = {
      x: 200, y: 200, type: 'ice', level: 1, branch: null,
      damage: 8, range: 115, fireRate: 0.7, pierce: false,
    };
    scene.inspector.peekTower(tower, { left: 300, top: 300, width: 40, height: 40 });
    expect(shown('tower-inspector')).toBe('block');

    scene._showConfirmExit();

    expect(shown('tower-inspector')).toBe('none');
  });

  it('still asks in a scene with no inspector', () => {
    scene.inspector.destroy();
    scene.inspector = null;

    scene._showConfirmExit();

    expect(shown('game-msg')).toBe('block');
  });

  it('leaves the cards alone once the level is over', () => {
    pinEnemy();
    scene.over = true;
    expect(shown('enemy-inspector')).toBe('block');

    scene._showConfirmExit();

    expect(shown('enemy-inspector')).toBe('block');
    expect(shown('game-msg')).not.toBe('block');
  });
});
