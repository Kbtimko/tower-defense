// loadShippedDOM pulls in GameScene, so Phaser and its heavy collaborators are stubbed.
vi.mock('phaser', () => ({
  default: {
    Scene: class { constructor(key) { this._key = key; } },
    GameObjects: { Container: class {} },
  },
}));
vi.mock('../entities/Hero.js', () => ({ Hero: class {} }));
vi.mock('../entities/Enemy.js', () => ({ Enemy: class {} }));
vi.mock('../systems/AmbientBackgroundLayer.js', () => ({ AmbientBackgroundLayer: class {} }));
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { SaveTools } from './SaveTools.js';
import { SettingsOverlay } from './SettingsOverlay.js';
import { SaveManager } from '../systems/SaveManager.js';
import { encodeProgress } from '../systems/saveCode.js';
import { loadShippedDOM } from '../scenes/gameSceneHarness.js';

const STORAGE_KEY = 'lastlight_save';

const el = (id) => document.getElementById(id);
const status = () => el('save-status').textContent;
const box = () => el('save-code');
const press = (name) => el(`save-${name}`).click();
const stored = () => JSON.parse(localStorage.getItem(STORAGE_KEY));

function type(text) {
  box().value = text;
  box().dispatchEvent(new Event('input', { bubbles: true }));
}

function codeFor(maps, version = 5) {
  return encodeProgress({ version, maps, upgrades: [], stats: {}, records: [], seenStoryBeats: {} });
}
const tenMaps = (...stars) => [...stars, ...new Array(10 - stars.length).fill(0)];

let save;
let clipboard;
let reload;
let tools;

function build(overrides = {}) {
  tools = new SaveTools({ save, root: el('save-tools'), clipboard, reload, ...overrides });
  tools.open();
  return tools;
}

beforeEach(() => {
  localStorage.clear();
  loadShippedDOM();
  save = new SaveManager();
  save.setStars(0, 2);
  save.setSettings({ masterVol: 0.3, muted: true, graphics: 'low' });
  clipboard = { writeText: vi.fn(() => Promise.resolve()) };
  reload = vi.fn();
});

afterEach(() => {
  tools?.close();
  tools = null;
  vi.restoreAllMocks();
});

describe('SaveTools markup', () => {
  it('ships a Progress block with three buttons, a hidden labelled box and a status line', () => {
    expect(el('save-tools').textContent).toContain('Progress');
    expect(el('save-copy').textContent).toBe('Copy save code');
    expect(el('save-load').textContent).toBe('Load save code');
    expect(el('save-reset').textContent).toBe('Reset progress');
    expect(box().hidden).toBe(true);
    expect(box().getAttribute('aria-label')).toBe('Save code');
    expect(el('save-status').getAttribute('role')).toBe('status');
  });
});

describe('Copy save code', () => {
  it('shows the code selected, copies it and says so', async () => {
    build();
    press('copy');
    const code = save.exportCode();
    expect(box().hidden).toBe(false);
    expect(box().value).toBe(code);
    expect([box().selectionStart, box().selectionEnd]).toEqual([0, code.length]);
    expect(clipboard.writeText).toHaveBeenCalledWith(code);
    await vi.waitFor(() => expect(status()).toBe('Copied. Paste it on your other device.'));
  });

  it('asks for a manual copy when the clipboard is refused', async () => {
    clipboard.writeText = vi.fn(() => Promise.reject(new Error('denied')));
    build();
    press('copy');
    await vi.waitFor(() => expect(status()).toBe('Copy the code above.'));
    expect(box().value).toBe(save.exportCode());
  });

  it('asks for a manual copy when there is no clipboard', () => {
    build({ clipboard: undefined });
    press('copy');
    expect(status()).toBe('Copy the code above.');
  });

  it('a late clipboard result does not overwrite a later button', async () => {
    let finish;
    clipboard.writeText = () => new Promise((resolve) => { finish = resolve; });
    build();
    press('copy');
    press('reset');
    finish();
    await Promise.resolve();
    await Promise.resolve();
    expect(status()).toBe('This erases all stars, upgrades and records.');
  });

  it('a late clipboard refusal does not write after the panel closed', async () => {
    let fail;
    clipboard.writeText = () => new Promise((_, reject) => { fail = reject; });
    build();
    press('copy');
    tools.close();
    fail(new Error('denied'));
    await Promise.resolve();
    await Promise.resolve();
    expect(status()).toBe('');
  });
});

describe('Load save code', () => {
  it('first press opens the empty box and writes nothing', () => {
    build();
    const before = localStorage.getItem(STORAGE_KEY);
    press('load');
    expect(box().hidden).toBe(false);
    expect(box().value).toBe('');
    expect(document.activeElement).toBe(box());
    expect(status()).toBe('');
    expect(localStorage.getItem(STORAGE_KEY)).toBe(before);
  });

  it('pressed again with the box empty, asks for a code', () => {
    build();
    press('load');
    box().blur();
    press('load');
    expect(status()).toBe('Paste a save code first.');
    expect(box().hidden).toBe(false);
    expect(document.activeElement).toBe(box());
  });

  it('after Copy, clears the own code instead of reading it', () => {
    build();
    press('copy');
    press('load');
    expect(box().value).toBe('');
    expect(el('save-load').textContent).toBe('Load save code');
  });

  it('after Copy, a code pasted over the own one is read', () => {
    build();
    press('copy');
    type(codeFor(tenMaps(3)));
    press('load');
    expect(status()).toBe('This has 3 stars on 1 map and replaces your progress.');
  });

  it.each([
    [tenMaps(1), 'This has 1 star on 1 map and replaces your progress.'],
    [tenMaps(3, 2), 'This has 5 stars on 2 maps and replaces your progress.'],
    [tenMaps(), 'This has 0 stars on 0 maps and replaces your progress.'],
  ])('describes a good code %j and arms the button', (maps, message) => {
    build();
    press('load');
    type(codeFor(maps));
    const before = localStorage.getItem(STORAGE_KEY);
    press('load');
    expect(status()).toBe(message);
    expect(el('save-load').textContent).toBe('Replace progress');
    expect(el('save-load').classList.contains('ui-btn--danger')).toBe(true);
    expect(localStorage.getItem(STORAGE_KEY)).toBe(before);
    expect(reload).not.toHaveBeenCalled();
  });

  it.each([
    ['nonsense', 'That code is not valid.'],
    [codeFor(tenMaps(), 6), 'That code is from a newer version of the game.'],
  ])('rejects %s without arming or writing', (code, message) => {
    build();
    press('load');
    type(code);
    const before = localStorage.getItem(STORAGE_KEY);
    press('load');
    press('load');
    expect(status()).toBe(message);
    expect(el('save-load').textContent).toBe('Load save code');
    expect(localStorage.getItem(STORAGE_KEY)).toBe(before);
    expect(reload).not.toHaveBeenCalled();
  });

  it('the armed press replaces progress, keeps settings and reloads once', () => {
    build();
    press('load');
    type(codeFor(tenMaps(3, 1)));
    press('load');
    const settings = stored().settings;
    press('load');
    press('load');
    press('load');
    expect(stored().maps).toEqual(tenMaps(3, 1));
    expect(stored().settings).toEqual(settings);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('says so and does not reload when storage refuses', () => {
    build();
    press('load');
    type(codeFor(tenMaps(3)));
    press('load');
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('full'); });
    press('load');
    expect(status()).toBe('Could not save on this device.');
    expect(el('save-load').textContent).toBe('Load save code');
    expect(el('save-load').classList.contains('ui-btn--danger')).toBe(false);
    expect(stored().maps).toEqual(tenMaps(2));
    expect(reload).not.toHaveBeenCalled();
  });
});

describe('Reset progress', () => {
  it('warns on the first press and writes nothing', () => {
    build();
    const before = localStorage.getItem(STORAGE_KEY);
    press('reset');
    expect(status()).toBe('This erases all stars, upgrades and records.');
    expect(el('save-reset').textContent).toBe('Erase everything');
    expect(el('save-reset').classList.contains('ui-btn--danger')).toBe(true);
    expect(localStorage.getItem(STORAGE_KEY)).toBe(before);
    expect(reload).not.toHaveBeenCalled();
  });

  it('the armed press erases, keeps settings and reloads once', () => {
    build();
    const settings = stored().settings;
    press('reset');
    press('reset');
    press('reset');
    press('reset');
    expect(stored().maps).toEqual(tenMaps());
    expect(stored().settings).toEqual(settings);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('says so and does not reload when storage refuses', () => {
    build();
    press('reset');
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('full'); });
    press('reset');
    expect(status()).toBe('Could not save on this device.');
    expect(el('save-reset').textContent).toBe('Reset progress');
    expect(reload).not.toHaveBeenCalled();
  });
});

describe('disarming', () => {
  function armLoad() {
    press('load');
    type(codeFor(tenMaps(3)));
    press('load');
  }

  function expectDisarmed() {
    for (const [name, label] of [['load', 'Load save code'], ['reset', 'Reset progress']]) {
      expect(el(`save-${name}`).textContent).toBe(label);
      expect(el(`save-${name}`).classList.contains('ui-btn--danger')).toBe(false);
    }
  }

  it('editing the text disarms, so the next press reads the new text', () => {
    build();
    armLoad();
    type(codeFor(tenMaps(1)));
    expectDisarmed();
    expect(status()).toBe('');
    press('load');
    expect(status()).toBe('This has 1 star on 1 map and replaces your progress.');
    expect(reload).not.toHaveBeenCalled();
  });

  it.each(['copy', 'reset'])('%s disarms an armed load', (other) => {
    build();
    armLoad();
    press(other);
    expect(el('save-load').textContent).toBe('Load save code');
    expect(el('save-load').classList.contains('ui-btn--danger')).toBe(false);
  });

  it.each(['copy', 'load'])('%s disarms an armed reset', (other) => {
    build();
    press('reset');
    press(other);
    expect(el('save-reset').textContent).toBe('Reset progress');
    press('reset');
    expect(reload).not.toHaveBeenCalled();
    expect(stored().maps).toEqual(tenMaps(2));
  });

  it('close disarms and empties the box', () => {
    build();
    press('reset');
    tools.close();
    expectDisarmed();
    expect(status()).toBe('');
    expect(box().hidden).toBe(true);
    expect(box().value).toBe('');
    tools.open();
    press('reset');
    expect(reload).not.toHaveBeenCalled();
  });

  it('open, close, open leaves one listener per button', () => {
    build();
    tools.open();
    tools.close();
    tools.open();
    press('copy');
    expect(clipboard.writeText).toHaveBeenCalledTimes(1);
    // A doubled listener would arm and act in one click.
    press('reset');
    expect(el('save-reset').textContent).toBe('Erase everything');
    expect(reload).not.toHaveBeenCalled();
  });

  it('close removes the listeners', () => {
    build();
    tools.close();
    press('copy');
    press('reset');
    expect(clipboard.writeText).not.toHaveBeenCalled();
    expect(status()).toBe('');
  });
});

describe('keys typed in the box', () => {
  it('stay out of the game, except Escape', () => {
    build();
    const seen = vi.fn();
    window.addEventListener('keydown', seen);
    for (const key of ['q', 'w', 'e', ' ', 'Escape']) {
      box().dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
    }
    window.removeEventListener('keydown', seen);
    expect(seen.mock.calls.map(([e]) => e.key)).toEqual(['Escape']);
  });
});

describe('missing save or markup', () => {
  it('does nothing without a save', () => {
    build({ save: undefined });
    press('reset');
    expect(status()).toBe('');
    expect(() => tools.close()).not.toThrow();
  });

  it('does nothing without the block', () => {
    expect(() => build({ root: null }).close()).not.toThrow();
  });
});

describe('inside SettingsOverlay', () => {
  const am = { getSettings: () => ({ masterVol: 0.8, sfxVol: 1, musicVol: 0.6, muted: false }) };
  const game = () => ({ registry: { get: (k) => (k === 'save' ? save : undefined), set: () => {} } });

  it('is live while the panel is open and reset on close', () => {
    const overlay = new SettingsOverlay(am, game());
    overlay.open();
    press('reset');
    expect(el('save-reset').textContent).toBe('Erase everything');
    overlay.close();
    expect(el('save-reset').textContent).toBe('Reset progress');
    press('reset');
    expect(el('save-reset').textContent).toBe('Reset progress');
  });

  it('Escape typed in the box still closes the panel', () => {
    const overlay = new SettingsOverlay(am, game());
    overlay.open();
    press('load');
    box().dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(el('settings-overlay').style.display).toBe('none');
  });
});
