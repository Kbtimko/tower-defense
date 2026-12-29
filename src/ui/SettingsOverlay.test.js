// loadShippedDOM pulls in GameScene, so Phaser and its heavy collaborators are stubbed.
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
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { SettingsOverlay } from './SettingsOverlay.js';
import { loadShippedDOM } from '../scenes/gameSceneHarness.js';
import { GRAPHICS_LEVELS } from '../data/graphicsQuality.js';

function setupDom() {
  while (document.body.firstChild) document.body.removeChild(document.body.firstChild);
  const overlay = document.createElement('div');
  overlay.id = 'settings-overlay';
  overlay.style.display = 'none';

  const closeBtn = document.createElement('button');
  closeBtn.id = 'settings-close';
  closeBtn.textContent = 'CLOSE';
  overlay.appendChild(closeBtn);

  for (const ch of ['master', 'sfx', 'music']) {
    const input = document.createElement('input');
    input.id = `vol-${ch}`;
    input.type = 'range';
    input.min = '0';
    input.max = '100';
    overlay.appendChild(input);

    const val = document.createElement('span');
    val.id = `vol-${ch}-val`;
    overlay.appendChild(val);
  }

  const mute = document.createElement('input');
  mute.id = 'mute-all';
  mute.type = 'checkbox';
  overlay.appendChild(mute);

  const ambient = document.createElement('input');
  ambient.id = 'reduce-motion';
  ambient.type = 'checkbox';
  overlay.appendChild(ambient);

  const graphics = document.createElement('select');
  graphics.id = 'graphics-quality';
  for (const v of ['auto', 'high', 'low']) {
    const o = document.createElement('option');
    o.value = v;
    o.textContent = v;
    graphics.appendChild(o);
  }
  overlay.appendChild(graphics);

  const autoSend = document.createElement('input');
  autoSend.id = 'auto-send';
  autoSend.type = 'checkbox';
  overlay.appendChild(autoSend);

  document.body.appendChild(overlay);
}

function makeGame(initial = true, graphics = 'auto') {
  const store = {
    ambientMotion: initial, mapGrade: initial, autoSend: initial,
    graphicsEnv: { webgl: true, touch: true },
    save: { setSettings: vi.fn(), getSettings: () => ({ graphics }) },
  };
  return {
    _store: store,
    registry: {
      get: (k) => store[k],
      set: (k, v) => { store[k] = v; },
    },
  };
}

function makeAm() {
  return {
    settings: { masterVol: 0.8, sfxVol: 1.0, musicVol: 0.6, muted: false },
    getSettings() { return { ...this.settings }; },
    setMasterVolume: vi.fn(function (v) { this.settings.masterVol = v; }),
    setSfxVolume:    vi.fn(function (v) { this.settings.sfxVol    = v; }),
    setMusicVolume:  vi.fn(function (v) { this.settings.musicVol  = v; }),
    setMuted:        vi.fn(function (v) { this.settings.muted     = v; }),
  };
}

beforeEach(() => setupDom());

describe('SettingsOverlay', () => {
  it('open() shows overlay and initializes sliders from AudioManager', () => {
    const am = makeAm();
    const ov = new SettingsOverlay(am);
    ov.open();
    expect(document.getElementById('settings-overlay').style.display).toBe('flex');
    expect(document.getElementById('vol-master').value).toBe('80');
    expect(document.getElementById('vol-sfx').value).toBe('100');
    expect(document.getElementById('vol-music').value).toBe('60');
    expect(document.getElementById('mute-all').checked).toBe(false);
  });

  it('slider input updates AudioManager + displayed value', () => {
    const am = makeAm();
    const ov = new SettingsOverlay(am);
    ov.open();
    const input = document.getElementById('vol-master');
    input.value = '42';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    expect(am.setMasterVolume).toHaveBeenCalledWith(0.42);
    expect(document.getElementById('vol-master-val').textContent).toBe('42');
  });

  it('mute checkbox toggles AudioManager.setMuted', () => {
    const am = makeAm();
    const ov = new SettingsOverlay(am);
    ov.open();
    const cb = document.getElementById('mute-all');
    cb.checked = true;
    cb.dispatchEvent(new Event('change', { bubbles: true }));
    expect(am.setMuted).toHaveBeenCalledWith(true);
  });

  it('close() hides overlay and removes listeners', () => {
    const am = makeAm();
    const ov = new SettingsOverlay(am);
    ov.open();
    ov.close();
    expect(document.getElementById('settings-overlay').style.display).toBe('none');
    am.setMasterVolume.mockClear();
    document.getElementById('vol-master').value = '50';
    document.getElementById('vol-master').dispatchEvent(new Event('input', { bubbles: true }));
    expect(am.setMasterVolume).not.toHaveBeenCalled();
    // Reopen and verify ONE active set, not multiple stacked from open():
    // (this implicitly verifies close removed prior dynamic listeners too)
    am.setMasterVolume.mockClear();
    ov.open();
    const reopenInput = document.getElementById('vol-master');
    reopenInput.value = '55';
    reopenInput.dispatchEvent(new Event('input', { bubbles: true }));
    expect(am.setMasterVolume).toHaveBeenCalledTimes(1);
  });

  it('calling open() while already open is a no-op (no listener accumulation)', () => {
    const am = makeAm();
    const ov = new SettingsOverlay(am);
    ov.open();
    ov.open(); // double-open should not add a second set of listeners
    am.setMasterVolume.mockClear();
    const input = document.getElementById('vol-master');
    input.value = '37';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    expect(am.setMasterVolume).toHaveBeenCalledTimes(1);
  });

  it('close-button click closes the overlay', () => {
    const am = makeAm();
    const ov = new SettingsOverlay(am);
    ov.open();
    document.getElementById('settings-close').click();
    expect(document.getElementById('settings-overlay').style.display).toBe('none');
  });

  it('Esc key closes the overlay', () => {
    const am = makeAm();
    const ov = new SettingsOverlay(am);
    ov.open();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(document.getElementById('settings-overlay').style.display).toBe('none');
  });

  it('clicking the backdrop (overlay element itself) closes the overlay', () => {
    const am = makeAm();
    const ov = new SettingsOverlay(am);
    ov.open();
    const overlay = document.getElementById('settings-overlay');
    overlay.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(overlay.style.display).toBe('none');
  });

  it('clicking a slider inside the overlay does NOT close it', () => {
    const am = makeAm();
    const ov = new SettingsOverlay(am);
    ov.open();
    document.getElementById('vol-master').dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(document.getElementById('settings-overlay').style.display).toBe('flex');
  });

  // Reduce motion is the inverse of ambientMotion: checked = ambientMotion false.
  it('reduce-motion is checked when ambientMotion is false, unchecked when true', () => {
    const off = new SettingsOverlay(makeAm(), makeGame(false));
    off.open();
    expect(document.getElementById('reduce-motion').checked).toBe(true);
    off.close();
    new SettingsOverlay(makeAm(), makeGame(true)).open();
    expect(document.getElementById('reduce-motion').checked).toBe(false);
  });

  it('checking reduce-motion sets ambientMotion false in the registry and the save', () => {
    const game = makeGame(true);
    new SettingsOverlay(makeAm(), game).open();
    const cb = document.getElementById('reduce-motion');
    cb.checked = true;
    cb.dispatchEvent(new Event('change', { bubbles: true }));
    expect(game.registry.get('ambientMotion')).toBe(false);
    expect(game._store.save.setSettings).toHaveBeenCalledWith({ ambientMotion: false });
  });

  it('the shipped index.html has the reduce-motion checkbox, the graphics select, and no old controls', () => {
    loadShippedDOM();
    expect(document.getElementById('reduce-motion').type).toBe('checkbox');
    const opts = [...document.getElementById('graphics-quality').options].map((o) => o.value);
    expect(opts).toEqual(GRAPHICS_LEVELS);
    expect(document.getElementById('ambient-motion')).toBeNull();
    expect(document.getElementById('map-grade')).toBeNull();
  });

  it('graphics-quality shows the saved level on open', () => {
    new SettingsOverlay(makeAm(), makeGame(true, 'low')).open();
    expect(document.getElementById('graphics-quality').value).toBe('low');
  });

  it('choosing High saves graphics and sets mapGrade, ambientFx and particleScale live', () => {
    const game = makeGame(true, 'low');
    game._store.mapGrade = false;
    game._store.ambientFx = false;
    game._store.particleScale = 0.5;
    new SettingsOverlay(makeAm(), game).open();
    const sel = document.getElementById('graphics-quality');
    sel.value = 'high';
    sel.dispatchEvent(new Event('change', { bubbles: true }));
    expect(game._store.save.setSettings).toHaveBeenCalledWith({ graphics: 'high' });
    expect(game.registry.get('mapGrade')).toBe(true);
    expect(game.registry.get('ambientFx')).toBe(true);
    expect(game.registry.get('particleScale')).toBe(1);
  });

  it('choosing Low turns grading and ambient off and halves particles', () => {
    const game = makeGame(true, 'high');
    new SettingsOverlay(makeAm(), game).open();
    const sel = document.getElementById('graphics-quality');
    sel.value = 'low';
    sel.dispatchEvent(new Event('change', { bubbles: true }));
    expect(game.registry.get('mapGrade')).toBe(false);
    expect(game.registry.get('ambientFx')).toBe(false);
    expect(game.registry.get('particleScale')).toBe(0.5);
  });

  it('close() removes both listeners: later changes do not touch the registry', () => {
    const game = makeGame(true, 'high');
    const ov = new SettingsOverlay(makeAm(), game);
    ov.open();
    ov.close();
    const sel = document.getElementById('graphics-quality');
    sel.value = 'low';
    sel.dispatchEvent(new Event('change', { bubbles: true }));
    const cb = document.getElementById('reduce-motion');
    cb.checked = true;
    cb.dispatchEvent(new Event('change', { bubbles: true }));
    expect(game._store.mapGrade).toBe(true);
    expect(game._store.ambientMotion).toBe(true);
    expect(game._store.save.setSettings).not.toHaveBeenCalled();
  });

  // Both polarities: an unwired checkbox starts unchecked, so the false case
  // alone would pass with no handler at all.
  it('auto-send checkbox reflects the registry flag on open', () => {
    const on = new SettingsOverlay(makeAm(), makeGame(true));
    on.open();
    expect(document.getElementById('auto-send').checked).toBe(true);
    on.close();
    new SettingsOverlay(makeAm(), makeGame(false)).open();
    expect(document.getElementById('auto-send').checked).toBe(false);
  });

  it('toggling auto-send updates the registry and persists', () => {
    const game = makeGame(true);
    new SettingsOverlay(makeAm(), game).open();
    const cb = document.getElementById('auto-send');
    cb.checked = false;
    cb.dispatchEvent(new Event('change', { bubbles: true }));
    expect(game.registry.get('autoSend')).toBe(false);
    expect(game._store.save.setSettings).toHaveBeenCalledWith({ autoSend: false });
  });

  it('a drag that starts inside the panel and ends on the backdrop does not close it', () => {
    new SettingsOverlay(makeAm()).open();
    const overlay = document.getElementById('settings-overlay');
    // The browser sends that click to the common ancestor: the overlay.
    document.getElementById('vol-master').dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
    overlay.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(overlay.style.display).toBe('flex');
  });

  it('a press and click on the backdrop closes it, also after a drag from inside', () => {
    new SettingsOverlay(makeAm()).open();
    const overlay = document.getElementById('settings-overlay');
    document.getElementById('vol-master').dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
    overlay.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    overlay.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
    overlay.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(overlay.style.display).toBe('none');
  });

  it('a press from before the last close does not block the next backdrop click', () => {
    const ov = new SettingsOverlay(makeAm());
    ov.open();
    document.getElementById('vol-master').dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
    ov.close();
    ov.open();
    const overlay = document.getElementById('settings-overlay');
    overlay.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(overlay.style.display).toBe('none');
  });

  it('the map screen button that opens this panel is labelled Settings', () => {
    loadShippedDOM();
    const button = document.getElementById('open-settings');
    expect(button.getAttribute('aria-label')).toBe('Settings');
    expect(button.querySelector('.mb-label').textContent).toBe('Settings');
    expect(button.querySelector('.mb-ico').textContent).toBe('🔧');
  });

  // #126: in a level the Progress block must not be reachable.
  it('open({ inLevel: true }) hides the Progress block, and a later open() shows it again', () => {
    loadShippedDOM();
    const ov = new SettingsOverlay(makeAm(), makeGame());
    ov.open({ inLevel: true });
    expect(document.getElementById('save-tools').hidden).toBe(true);
    ov.close();
    ov.open();
    expect(document.getElementById('save-tools').hidden).toBe(false);
  });

  it('open({ inLevel: true }) leaves the save buttons unwired', () => {
    loadShippedDOM();
    const reset = () => document.getElementById('save-reset');
    const ov = new SettingsOverlay(makeAm(), makeGame());
    ov.open({ inLevel: true });
    reset().click();
    expect(reset().textContent).toBe('Reset progress');
    ov.close();
    ov.open();
    reset().click();
    expect(reset().textContent).toBe('Erase everything');
  });

  it.each([
    ['CLOSE', () => document.getElementById('settings-close').click()],
    ['Escape', () => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))],
    ['a backdrop press', () => {
      const overlay = document.getElementById('settings-overlay');
      overlay.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
      overlay.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    }],
  ])('onClose runs once when closed by %s', (_name, dismiss) => {
    const onClose = vi.fn();
    const ov = new SettingsOverlay(makeAm());
    ov.open({ onClose });
    dismiss();
    expect(onClose).toHaveBeenCalledTimes(1);
    ov.close();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('close({ notify: false }) drops onClose, also for a later open and close', () => {
    const onClose = vi.fn();
    const ov = new SettingsOverlay(makeAm());
    ov.open({ onClose });
    ov.close({ notify: false });
    ov.open();
    ov.close();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('isOpen follows open and close', () => {
    const ov = new SettingsOverlay(makeAm());
    expect(ov.isOpen).toBe(false);
    ov.open();
    expect(ov.isOpen).toBe(true);
    ov.close();
    expect(ov.isOpen).toBe(false);
  });

  // Left on a HUD button, Space or Enter would press it behind the panel. CLOSE
  // is not the target: a held Enter would repeat straight into it.
  it('open({ inLevel: true }) moves focus off the HUD button into the panel', () => {
    loadShippedDOM();
    document.getElementById('open-settings-level').focus();
    new SettingsOverlay(makeAm(), makeGame()).open({ inLevel: true });
    expect(document.activeElement).toBe(document.getElementById('settings-overlay-inner'));
  });

  it('open() from the world map leaves focus where it was', () => {
    loadShippedDOM();
    const button = document.getElementById('open-settings');
    button.focus();
    new SettingsOverlay(makeAm(), makeGame()).open();
    expect(document.activeElement).toBe(button);
  });

  // Tab must not reach the HUD, or "Abandon level?" outside it, behind the in-level panel.
  const inert = () => ['hud-layer', 'game-msg'].map((id) => document.getElementById(id).hasAttribute('inert'));

  it.each([
    ['CLOSE', () => document.getElementById('settings-close').click()],
    ['Escape', () => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))],
    ['the backdrop', () => document.getElementById('settings-overlay').click()],
  ])('an in-level open makes the HUD and the question inert until closed by %s', (_name, dismiss) => {
    loadShippedDOM();
    // An inert ancestor would take the panel with it.
    expect(document.getElementById('hud-layer').contains(document.getElementById('settings-overlay'))).toBe(false);
    new SettingsOverlay(makeAm(), makeGame()).open({ inLevel: true });
    expect(inert()).toEqual([true, true]);
    dismiss();
    expect(inert()).toEqual([false, false]);
  });

  it('a world-map open leaves the HUD and the question alone', () => {
    loadShippedDOM();
    new SettingsOverlay(makeAm(), makeGame()).open();
    expect(inert()).toEqual([false, false]);
  });
});
