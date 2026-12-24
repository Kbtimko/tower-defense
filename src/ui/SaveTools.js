// The "Progress" block of the Settings panel: copy, load and reset the save.
import { CONFIRM_GUARD_MS } from '../data/input.js';

const BUTTONS = {
  copy:  { id: 'save-copy',  label: 'Copy save code' },
  load:  { id: 'save-load',  label: 'Load save code', armed: 'Replace progress' },
  reset: { id: 'save-reset', label: 'Reset progress', armed: 'Erase everything' },
};

const REFUSALS = {
  invalid: 'That code is not valid.',
  newer:   'That code is from a newer version of the game.',
};

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

export class SaveTools {
  constructor({ save, root, clipboard, reload }) {
    this._save      = save;
    this._root      = root;
    this._clipboard = clipboard;
    this._reload    = reload;
    this._listeners = null;
    // Bumped by every action, so a late clipboard result can tell it is stale.
    this._turn      = 0;
    this._armed     = null;
    this._armedAt   = 0;
    this._reloading = false;
  }

  open() {
    if (!this._save || !this._root || this._listeners) return;
    this._buttons = Object.fromEntries(Object.entries(BUTTONS)
      .map(([name, { id }]) => [name, this._root.querySelector(`#${id}`)]));
    this._box    = this._root.querySelector('#save-code');
    this._status = this._root.querySelector('#save-status');
    this._listeners = new AbortController();
    const { signal } = this._listeners;
    const press = { copy: () => this._copy(), load: () => this._load(), reset: () => this._reset() };
    for (const [name, button] of Object.entries(this._buttons)) {
      button.addEventListener('click', () => {
        const tooSoon = this._armed === name && performance.now() - this._armedAt < CONFIRM_GUARD_MS;
        if (!this._reloading && !tooSoon) press[name]();
      }, { signal });
      // A held Enter repeats the click and would outlast the guard.
      button.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.repeat) e.preventDefault(); }, { signal });
    }
    this._box.addEventListener('input', () => this._clear(), { signal });
    // Letters typed here are hero ability keys to the game. Escape still has to
    // reach the panel's close handler.
    this._box.addEventListener('keydown', (e) => { if (e.key !== 'Escape') e.stopPropagation(); }, { signal });
  }

  close() {
    if (!this._listeners) return;
    this._listeners.abort();
    this._listeners = null;
    this._clear();
    this._box.value    = '';
    this._box.hidden   = true;
    this._box.readOnly = false;
  }

  // Every action starts here: disarm whatever was armed and drop the old message.
  _clear() {
    this._turn++;
    this._armed = null;
    this._pending = null;
    for (const [name, button] of Object.entries(this._buttons)) {
      button.textContent = BUTTONS[name].label;
      button.classList.remove('ui-btn--danger');
    }
    this._say('');
  }

  _say(message) { this._status.textContent = message; }

  _arm(name, warning) {
    this._armed = name;
    this._armedAt = performance.now();
    this._buttons[name].textContent = BUTTONS[name].armed;
    this._buttons[name].classList.add('ui-btn--danger');
    this._say(warning);
  }

  _copy() {
    this._clear();
    const code = this._save.exportCode();
    this._box.value  = code;
    this._box.hidden = false;
    // Nothing to type here, and a readonly box raises no phone keyboard.
    this._box.readOnly = true;
    this._box.focus();
    this._box.select();
    // Selecting scrolls to the end; show where the code starts.
    this._box.scrollTop = 0;

    const turn = this._turn;
    const report = (message) => { if (turn === this._turn) this._say(message); };
    const byHand = () => report('Copy the code above.');
    if (!this._clipboard?.writeText) return byHand();
    // Called inside the click: Safari refuses a write made after an await.
    this._clipboard.writeText(code).then(() => report('Copied. Paste it on your other device.'), byHand);
  }

  _load() {
    if (this._armed === 'load') {
      this._commit(this._save.replaceProgress(this._pending));
      return;
    }
    this._clear();
    // A readonly box holds this device's own code, which is not something to
    // load: make room for a paste.
    const opening = this._box.hidden || this._box.readOnly;
    if (opening || !this._box.value.trim()) {
      this._box.value    = '';
      this._box.hidden   = false;
      this._box.readOnly = false;
      this._box.focus();
      if (!opening) this._say('Paste a save code first.');
      return;
    }
    const result = this._save.readCode(this._box.value);
    if (!result.ok) {
      this._say(REFUSALS[result.reason]);
      return;
    }
    this._pending = result.progress;
    this._arm('load',
      `This has ${plural(result.stars, 'star')} on ${plural(result.mapsCleared, 'map')} and replaces your progress.`);
  }

  _reset() {
    if (this._armed === 'reset') {
      this._commit(this._save.resetProgress());
      return;
    }
    this._clear();
    this._arm('reset', 'This erases all stars, upgrades and records.');
  }

  // Scenes and audio copy save values at start, so a changed save needs a fresh boot.
  _commit(saved) {
    if (!saved) {
      this._clear();
      this._say('Could not save on this device.');
      return;
    }
    // reload() returns before the page goes away; ignore presses until it does.
    this._reloading = true;
    this._reload();
  }
}
