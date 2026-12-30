import { resolveGraphics } from '../systems/graphicsQuality.js';
import { SaveTools } from './SaveTools.js';

const CHANNELS = [
  { id: 'master', input: 'vol-master', val: 'vol-master-val', setter: 'setMasterVolume', key: 'masterVol' },
  { id: 'sfx',    input: 'vol-sfx',    val: 'vol-sfx-val',    setter: 'setSfxVolume',    key: 'sfxVol'    },
  { id: 'music',  input: 'vol-music',  val: 'vol-music-val',  setter: 'setMusicVolume',  key: 'musicVol'  },
];
// What a level leaves focusable behind the panel; "Abandon level?" is outside the HUD.
const BEHIND = ['hud-layer', 'game-msg'];

export class SettingsOverlay {
  constructor(audioManager, game = null) {
    this._am        = audioManager;
    this._game      = game;
    this._overlay   = document.getElementById('settings-overlay');
    this._closeBtn  = document.getElementById('settings-close');
    this._mute      = document.getElementById('mute-all');
    this._listeners = [];
    this._saveTools = new SaveTools({
      save:      game?.registry.get('save'),
      root:      document.getElementById('save-tools'),
      clipboard: navigator.clipboard,
      reload:    () => location.reload(),
    });
    this._onClose   = () => this.close();
    // Selecting text and releasing outside the panel clicks the overlay, so the
    // press has to have started there too.
    this._pressedInside = false;
    this._onPress = (e) => { this._pressedInside = e.target !== this._overlay; };
    this._onBackdrop = (e) => { if (e.target === this._overlay && !this._pressedInside) this.close(); };
    this._onEsc     = (e) => { if (e.key === 'Escape') this.close(); };
  }

  get isOpen() {
    return this._overlay.style.display === 'flex';
  }

  open({ inLevel = false, onClose = null } = {}) {
    if (this.isOpen) return;
    this._onClosed = onClose;
    // Erasing or replacing progress mid-level is too easy a mistake; the block
    // stays on the world map only.
    const saveBlock = document.getElementById('save-tools');
    if (saveBlock) saveBlock.hidden = inLevel;
    const s = this._am.getSettings();
    for (const ch of CHANNELS) {
      const input = document.getElementById(ch.input);
      const valEl = document.getElementById(ch.val);
      const pct = Math.round(s[ch.key] * 100);
      input.value         = String(pct);
      valEl.textContent   = String(pct);
      const handler = (e) => {
        const v = Number(e.target.value);
        valEl.textContent = String(v);
        this._am[ch.setter](v / 100);
      };
      input.addEventListener('input', handler);
      this._listeners.push({ el: input, evt: 'input', fn: handler });
    }
    this._mute.checked = s.muted;
    const muteHandler = (e) => this._am.setMuted(e.target.checked);
    this._mute.addEventListener('change', muteHandler);
    this._listeners.push({ el: this._mute, evt: 'change', fn: muteHandler });
    // Reduce motion is the old Ambient motion with the polarity flipped; every
    // consumer still reads the registry's ambientMotion.
    const reduceCb = document.getElementById('reduce-motion');
    if (this._game && reduceCb) {
      reduceCb.checked = this._game.registry.get('ambientMotion') === false;
      const reduceHandler = (e) => {
        const v = !e.target.checked;
        this._game.registry.set('ambientMotion', v);
        this._game.registry.get('save')?.setSettings({ ambientMotion: v });
      };
      reduceCb.addEventListener('change', reduceHandler);
      this._listeners.push({ el: reduceCb, evt: 'change', fn: reduceHandler });
    }
    // The ambient layer and particles read their flags live; the grade is read
    // by GameScene at level start, so it shows from the next level on.
    const graphicsSel = document.getElementById('graphics-quality');
    if (this._game && graphicsSel) {
      const registry = this._game.registry;
      graphicsSel.value = registry.get('save')?.getSettings().graphics ?? 'auto';
      const graphicsHandler = (e) => {
        const graphics = e.target.value;
        registry.get('save')?.setSettings({ graphics });
        const r = resolveGraphics(graphics, registry.get('graphicsEnv') ?? { webgl: false, touch: false });
        registry.set('mapGrade', r.mapGrade);
        registry.set('ambientFx', r.ambientFx);
        registry.set('particleScale', r.particleScale);
      };
      graphicsSel.addEventListener('change', graphicsHandler);
      this._listeners.push({ el: graphicsSel, evt: 'change', fn: graphicsHandler });
    }
    const autoSendCb = document.getElementById('auto-send');
    if (this._game && autoSendCb) {
      autoSendCb.checked = this._game.registry.get('autoSend') !== false;
      const autoSendHandler = (e) => {
        const v = e.target.checked;
        this._game.registry.set('autoSend', v);
        this._game.registry.get('save')?.setSettings({ autoSend: v });
      };
      autoSendCb.addEventListener('change', autoSendHandler);
      this._listeners.push({ el: autoSendCb, evt: 'change', fn: autoSendHandler });
    }
    if (!inLevel) this._saveTools.open();
    this._closeBtn.addEventListener('click', this._onClose);
    this._pressedInside = false;
    this._overlay.addEventListener('pointerdown', this._onPress);
    this._overlay.addEventListener('click', this._onBackdrop);
    document.addEventListener('keydown', this._onEsc);
    this._overlay.style.display = 'flex';
    // Focus left on a HUD button would let Space or Enter press it behind the
    // panel. The container, not CLOSE: a held Enter would repeat into closing.
    if (inLevel) {
      // Keeps Tab off the buttons behind the panel.
      for (const id of BEHIND) document.getElementById(id)?.setAttribute('inert', '');
      document.getElementById('settings-overlay-inner')?.focus();
    }
  }

  // notify: false is for a scene shutting down, which must not be resumed.
  close({ notify = true } = {}) {
    this._saveTools.close();
    for (const l of this._listeners) l.el.removeEventListener(l.evt, l.fn);
    this._listeners = [];
    this._closeBtn.removeEventListener('click', this._onClose);
    this._overlay.removeEventListener('pointerdown', this._onPress);
    this._overlay.removeEventListener('click', this._onBackdrop);
    document.removeEventListener('keydown', this._onEsc);
    this._overlay.style.display = 'none';
    for (const id of BEHIND) document.getElementById(id)?.removeAttribute('inert');
    const onClosed = this._onClosed;
    this._onClosed = null;
    if (notify) onClosed?.();
  }
}
