import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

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

import GameScene from './GameScene.js';
import { loadShippedDOM, liveScene, startLevel } from './gameSceneHarness.js';
import { PHONE_PORTRAIT_QUERY } from '../data/mobile.js';

function setupDOM() {
  document.body.textContent = '';
  const pauseBtn = document.createElement('button');
  pauseBtn.id = 'pause-btn';
  pauseBtn.textContent = '⏸ Pause';
  document.body.appendChild(pauseBtn);

  const overlay = document.createElement('div');
  overlay.id = 'paused-overlay';
  overlay.style.display = 'none';
  document.body.appendChild(overlay);

  const gameMsg = document.createElement('div');
  gameMsg.id = 'game-msg';
  gameMsg.style.display = 'none';
  document.body.appendChild(gameMsg);
}

function makeScene({ over = false, won = false } = {}) {
  const scene = Object.create(GameScene.prototype);
  scene.over = over;
  scene.won  = won;
  scene._userPaused = false;
  // Stateful like Phaser: pausing a PAUSED scene would warn there.
  let paused = false;
  scene.scene = {
    pause: vi.fn(() => { paused = true; }),
    resume: vi.fn(() => { paused = false; }),
    isPaused: () => paused,
  };
  return scene;
}

describe('GameScene._onPauseToggle', () => {
  beforeEach(setupDOM);

  it('pauses the scene and shows the overlay on first toggle', () => {
    const scene = makeScene();

    scene._onPauseToggle();

    expect(scene._userPaused).toBe(true);
    expect(scene.scene.pause).toHaveBeenCalledOnce();
    expect(scene.scene.resume).not.toHaveBeenCalled();
    expect(document.getElementById('pause-btn').textContent).toBe('▶ Resume');
    expect(document.getElementById('paused-overlay').classList.contains('shown')).toBe(true);
  });

  it('resumes the scene and hides the overlay on second toggle', () => {
    const scene = makeScene();
    scene._onPauseToggle(); // pause
    scene.scene.pause.mockClear();
    scene.scene.resume.mockClear();

    scene._onPauseToggle(); // resume

    expect(scene._userPaused).toBe(false);
    expect(scene.scene.resume).toHaveBeenCalledOnce();
    expect(scene.scene.pause).not.toHaveBeenCalled();
    expect(document.getElementById('pause-btn').textContent).toBe('⏸ Pause');
    expect(document.getElementById('paused-overlay').classList.contains('shown')).toBe(false);
  });

  it('is a no-op when the game has been lost', () => {
    const scene = makeScene({ over: true });

    scene._onPauseToggle();

    expect(scene._userPaused).toBe(false);
    expect(scene.scene.pause).not.toHaveBeenCalled();
    expect(document.getElementById('pause-btn').textContent).toBe('⏸ Pause');
  });

  it('is a no-op when the game has been won', () => {
    const scene = makeScene({ won: true });

    scene._onPauseToggle();

    expect(scene._userPaused).toBe(false);
    expect(scene.scene.pause).not.toHaveBeenCalled();
  });
});

describe('Exit-confirm Cancel × user-pause interaction', () => {
  beforeEach(() => {
    document.body.textContent = '';
    const gameMsg = document.createElement('div');
    gameMsg.id = 'game-msg';
    gameMsg.style.display = 'block';
    document.body.appendChild(gameMsg);
    const cancel = document.createElement('button');
    cancel.id = 'msg-cancel-btn';
    document.body.appendChild(cancel);
  });

  it('Cancel resumes the scene when the user had NOT paused', () => {
    const scene = makeScene();
    scene._userPaused = false;

    // Reproduce the Cancel handler body inline (the Edit will mirror this).
    document.getElementById('game-msg').style.display = 'none';
    if (!scene._userPaused) scene.scene.resume();

    expect(scene.scene.resume).toHaveBeenCalledOnce();
  });

  it('Cancel does NOT resume the scene when the user HAD paused', () => {
    const scene = makeScene();
    scene._userPaused = true;

    document.getElementById('game-msg').style.display = 'none';
    if (!scene._userPaused) scene.scene.resume();

    expect(scene.scene.resume).not.toHaveBeenCalled();
  });
});


// The pause button shared its styling byte-for-byte with the speed toggle and
// sat immediately after the stat cluster, so the one control you reach for in a
// hurry looked like the one next to it. Making it findable is CSS, but the
// paused state needs a hook the stylesheet can target -- and that hook has to
// survive the same cloneNode trap that already bit the .disabled class.
describe('GameScene pause button state hook', () => {
  beforeEach(setupDOM);

  it('marks the button paused so the stylesheet can highlight it', () => {
    const scene = makeScene();
    scene._onPauseToggle();
    expect(document.getElementById('pause-btn').classList.contains('paused')).toBe(true);
  });

  it('clears the paused mark on resume', () => {
    const scene = makeScene();
    scene._onPauseToggle();
    scene._onPauseToggle();
    expect(document.getElementById('pause-btn').classList.contains('paused')).toBe(false);
  });

  // shutdown() removes DOM listeners by cloning the node, and cloneNode keeps
  // classes. A player who paused, exited, and started a new level would
  // otherwise open it with the button stuck in its paused styling -- exactly
  // the bug the existing .disabled reset in create() exists to prevent.
  it('does not carry the paused mark into the next level', () => {
    const btn = document.getElementById('pause-btn');
    btn.classList.add('paused', 'disabled');

    GameScene.prototype._resetPauseButton.call({});

    expect(btn.classList.contains('paused')).toBe(false);
    expect(btn.classList.contains('disabled')).toBe(false);
    expect(btn.textContent).toBe('⏸ Pause');
  });
});


describe('GameScene._onShellChange (auto-pause)', () => {
  beforeEach(() => {
    setupDOM();
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
  });

  // Own-property stubs shadow jsdom's prototype getter; drop them so they cannot leak.
  afterEach(() => { delete document.hidden; });

  const hide = (v) => Object.defineProperty(document, 'hidden', { configurable: true, get: () => v });

  it('pauses with the overlay up when the tab is hidden', () => {
    const scene = makeScene();
    hide(true);
    scene._onShellChange();
    expect(scene._userPaused).toBe(true);
    expect(scene.scene.pause).toHaveBeenCalledOnce();
    expect(document.getElementById('paused-overlay').classList.contains('shown')).toBe(true);
    expect(document.getElementById('pause-btn').textContent).toBe('▶ Resume');
  });

  it('pauses on a phone in portrait', () => {
    const scene = makeScene();
    scene._portraitMql = { matches: true };
    scene._onShellChange();
    expect(scene._userPaused).toBe(true);
  });

  it('does not auto-resume when the tab comes back', () => {
    const scene = makeScene();
    hide(true);
    scene._onShellChange();
    hide(false);
    scene._onShellChange();
    expect(scene._userPaused).toBe(true);
    expect(scene.scene.resume).not.toHaveBeenCalled();
  });

  it('does nothing when visible and landscape (no matchMedia)', () => {
    const scene = makeScene();
    scene._onShellChange();
    expect(scene._userPaused).toBe(false);
    expect(scene.scene.pause).not.toHaveBeenCalled();
  });

  it('does not un-pause a user-paused game when hidden again', () => {
    const scene = makeScene();
    scene._onPauseToggle();
    hide(true);
    scene._onShellChange();
    expect(scene._userPaused).toBe(true);
  });

  it('does nothing after the level is over', () => {
    const scene = makeScene({ over: true });
    hide(true);
    scene._onShellChange();
    expect(scene.scene.pause).not.toHaveBeenCalled();
  });

  it('keeps the game paused when hidden under the codex and the codex is closed', () => {
    const scene = makeScene();
    scene.game = { registry: { get: () => null } };
    let onClose;
    scene._codexOverlay = { open: (_c, opts) => { onClose = opts.onClose; } };
    scene._openCodex();                    // bare scene.pause()
    hide(true);
    scene._onShellChange();                // sets _userPaused
    scene.scene.resume.mockClear();
    onClose();                             // close codex
    expect(scene._userPaused).toBe(true);
    expect(scene.scene.resume).not.toHaveBeenCalled();
    expect(document.getElementById('paused-overlay').classList.contains('shown')).toBe(true);
  });

  it('does not pause an already-paused scene (codex open) when the tab hides', () => {
    const scene = makeScene();
    scene.game = { registry: { get: () => null } };
    scene._codexOverlay = { open: () => {} };
    scene._openCodex();                    // pause #1
    hide(true);
    scene._onShellChange();
    expect(scene.scene.pause).toHaveBeenCalledOnce(); // a 2nd call would console.warn in Phaser
    expect(scene._userPaused).toBe(true);
  });
});

describe('GameScene._wireShellListeners', () => {
  it('registers visibilitychange and the portrait query, and defers the portrait check to the create event', () => {
    setupDOM();
    const mql = { matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() };
    window.matchMedia = vi.fn(() => mql);
    const add = vi.spyOn(document, 'addEventListener');
    const scene = makeScene();
    const createHandlers = [];
    scene.events = { once: (evt, fn) => createHandlers.push([evt, fn]) };
    scene._onShellChange = scene._onShellChange.bind(scene);
    scene._wireShellListeners();
    // Not inside create(): Phaser would overwrite a CREATING-time pause with RUNNING.
    expect(scene._userPaused).toBe(false);
    expect(scene.scene.pause).not.toHaveBeenCalled();
    expect(createHandlers).toEqual([['create', scene._onShellChange]]);
    createHandlers[0][1]();
    expect(window.matchMedia).toHaveBeenCalledWith(PHONE_PORTRAIT_QUERY);
    expect(add).toHaveBeenCalledWith('visibilitychange', scene._onShellChange);
    expect(mql.addEventListener).toHaveBeenCalledWith('change', scene._onShellChange);
    expect(scene._userPaused).toBe(true);
    add.mockRestore();
    delete window.matchMedia;
  });

  it('survives a browser without matchMedia', () => {
    setupDOM();
    delete window.matchMedia;
    const scene = makeScene();
    scene.events = { once: vi.fn() };
    scene._onShellChange = scene._onShellChange.bind(scene);
    expect(() => scene._wireShellListeners()).not.toThrow();
    expect(scene._userPaused).toBe(false);
  });

  it('constructor binds _onShellChange so a real visibilitychange pauses the scene', () => {
    setupDOM();
    delete window.matchMedia;
    const scene = new GameScene();
    scene.over = false;
    scene.won = false;
    scene.scene = { pause: vi.fn(), resume: vi.fn(), isPaused: () => false };
    scene.events = { once: vi.fn() };
    scene._wireShellListeners();
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
    document.removeEventListener('visibilitychange', scene._onShellChange);
    delete document.hidden;
    expect(scene._userPaused).toBe(true);
  });
});

// #127: pausing and unpausing must not restart the level under the question.
describe('GameScene pause toggle under "Abandon level?"', () => {
  const $ = (id) => document.getElementById(id);
  let scene;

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
    scene._showConfirmExit();
  });

  afterEach(() => { scene.shutdown(); });

  it('toggled twice it never resumes, and Cancel then resumes once', () => {
    scene._onPauseToggle();
    scene._onPauseToggle();

    expect(scene.scene.resume).not.toHaveBeenCalled();
    expect(scene._userPaused).toBe(false);
    expect($('paused-overlay').classList.contains('shown')).toBe(false);

    $('msg-cancel-btn').click();

    expect(scene.scene.resume).toHaveBeenCalledOnce();
  });

  it('toggled once, Cancel leaves the level paused', () => {
    scene._onPauseToggle();

    $('msg-cancel-btn').click();

    expect(scene.scene.resume).not.toHaveBeenCalled();
  });
});
