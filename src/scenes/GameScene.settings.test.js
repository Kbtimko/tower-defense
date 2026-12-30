// Settings during a level (#126): the real GameScene create/shutdown, the real
// SettingsOverlay and the shipped markup.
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

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { loadShippedDOM, liveScene, startLevel } from './gameSceneHarness.js';

const $ = (id) => document.getElementById(id);
const panel = () => $('settings-overlay').style.display;

let scene, am, paused, live;

beforeEach(() => {
  loadShippedDOM();
  am = {
    getSettings: () => ({ masterVol: 1, sfxVol: 1, musicVol: 1, muted: false }),
    setMuted: vi.fn(), playMusic: vi.fn(), stopMusic: vi.fn(), playSfx: vi.fn(), setCombatActive: vi.fn(),
  };
  scene = liveScene({ registry: { ambientMotion: false, audio: am } });
  // Stateful like Phaser, which warns when a PAUSED scene is paused again.
  paused = false;
  Object.assign(scene.scene, {
    pause: vi.fn(() => { paused = true; }),
    resume: vi.fn(() => { paused = false; }),
    isPaused: () => paused,
  });
  startLevel(scene, { mapId: 0, heroId: 'rael' });
  live = true;
});

afterEach(() => { if (live) scene.shutdown(); });

describe('GameScene Settings during a level', () => {
  it('the rail button pauses a running level, and CLOSE resumes it', () => {
    $('open-settings-level').click();
    expect(panel()).toBe('flex');
    expect(scene.scene.pause).toHaveBeenCalledOnce();

    $('settings-close').click();

    expect(panel()).toBe('none');
    expect(scene.scene.resume).toHaveBeenCalledOnce();
  });

  it('hides the Progress block', () => {
    scene._openSettings();
    expect($('save-tools').hidden).toBe(true);
  });

  it('leaves a level the player paused paused, without pausing it again', () => {
    scene._onPauseToggle();
    scene.scene.pause.mockClear();

    scene._openSettings();
    $('settings-close').click();

    expect(scene.scene.pause).not.toHaveBeenCalled();
    expect(scene.scene.resume).not.toHaveBeenCalled();
    expect($('paused-overlay').classList.contains('shown')).toBe(true);
  });

  it('does not resume under the "Abandon level?" question', () => {
    scene._showConfirmExit();
    scene.scene.pause.mockClear();

    scene._openSettings();
    $('settings-close').click();

    expect(scene.scene.pause).not.toHaveBeenCalled();
    expect(scene.scene.resume).not.toHaveBeenCalled();
  });

  it('stays paused when auto-pause fires while the panel is open', () => {
    scene._openSettings();
    scene._onPauseToggle();

    $('settings-close').click();

    expect(scene.scene.resume).not.toHaveBeenCalled();
  });

  it.each(['over', 'won'])('does nothing once the level is %s', (flag) => {
    scene[flag] = true;
    scene._openSettings();

    expect(panel()).not.toBe('flex');
    expect(scene.scene.pause).not.toHaveBeenCalled();
  });

  // isPaused() stays false until Phaser processes the queued pause, so a second
  // press in the same frame must be stopped by the panel being open.
  it('a second press changes nothing', () => {
    scene.scene.isPaused = () => false;
    scene._openSettings();
    scene._openSettings();

    $('settings-close').click();

    expect(scene.scene.pause).toHaveBeenCalledOnce();
    expect(scene.scene.resume).toHaveBeenCalledOnce();
  });

  it('closes the radial menu before opening', () => {
    const close = vi.spyOn(scene, '_closeRadial').mockImplementation(() => {
      expect(panel()).not.toBe('flex');
    });
    scene._openSettings();

    expect(close).toHaveBeenCalledOnce();
    expect(panel()).toBe('flex');
    close.mockRestore();
  });

  // Both inspector cards stack above the panel, and the controller has its own
  // Escape listener, so nothing may be left up behind Settings.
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

    scene._openSettings();

    expect(scene.inspector.pinned).toBeNull();
    expect($('enemy-inspector').style.display).toBe('none');
    expect($('inspect-peek').style.display).toBe('none');
  });

  it('opens in a scene with no inspector', () => {
    scene.inspector.destroy();
    scene.inspector = null;

    scene._openSettings();

    expect(panel()).toBe('flex');
  });

  it('mute goes to the game audio manager', () => {
    scene._openSettings();
    $('mute-all').checked = true;
    $('mute-all').dispatchEvent(new Event('change', { bubbles: true }));

    expect(am.setMuted).toHaveBeenCalledWith(true);
  });

  it('shutdown closes the panel without resuming and unwires the button', () => {
    const button = $('open-settings-level');
    scene._openSettings();

    scene.shutdown();
    live = false;

    expect(panel()).toBe('none');
    expect(scene.scene.resume).not.toHaveBeenCalled();
    expect(scene._settingsOverlay).toBeNull();
    expect($('open-settings-level')).not.toBe(button);
    $('open-settings-level').click();
    expect(panel()).toBe('none');
  });

  it('shutdown with the panel open leaves the HUD and the question usable for the next level', () => {
    scene._openSettings();
    expect($('hud-layer').hasAttribute('inert')).toBe(true);
    expect($('game-msg').hasAttribute('inert')).toBe(true);

    scene.shutdown();
    live = false;

    expect($('hud-layer').hasAttribute('inert')).toBe(false);
    expect($('game-msg').hasAttribute('inert')).toBe(false);
  });
});
