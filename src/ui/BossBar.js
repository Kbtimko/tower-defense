import { STORY_SPEAKERS } from '../data/story.js';
import { pulseClass } from './pulse.js';

// The final boss's health across the top of the map: her name, a mark where each phase
// begins, and a speaker's line under it when one does. The elements sit outside #hud-layer
// like the wave banner, so shutdown must call hide().
export class BossBar {
  constructor() {
    const id = name => document.getElementById(name);
    this._root = id('boss-bar');
    this._name = id('boss-bar-name');
    this._track = id('boss-bar-track');
    this._fill = id('boss-bar-fill');
    this._line = id('boss-bar-line');
    this._boss = null;
    this._drawn = -1;
  }

  show(boss) {
    if (!this._root) return;
    this.hide();
    this._boss = boss;
    this._name.textContent = boss.def.name;
    this._track.querySelectorAll('i').forEach(mark => mark.remove());
    for (const { below } of boss.def.boss.phases) {
      if (!below) continue;
      const mark = document.createElement('i');
      mark.style.left = `${below * 100}%`;
      this._track.appendChild(mark);
    }
    this.update();
    this._root.classList.add('show');
  }

  // Every frame, so the DOM is only touched when her health or phase has moved.
  update() {
    const boss = this._boss;
    if (!boss) return;
    if (boss.hp !== this._drawn) {
      this._drawn = boss.hp;
      this._fill.style.transform = `scaleX(${boss.hp / boss.maxHp})`;
    }
    this._root.dataset.phase = boss.phase ?? 0;
    if (boss.dead) {
      this._boss = null;
      this._root.classList.remove('show');
    }
  }

  say(line) {
    if (!this._line || !line) return;
    const { name, color } = STORY_SPEAKERS[line.speaker];
    const who = document.createElement('b');
    who.textContent = `${name}:`;
    who.style.color = `#${color.toString(16).padStart(6, '0')}`;
    this._line.replaceChildren(who, ` ${line.text}`);
    pulseClass(this._line, 'show');
  }

  hide() {
    this._boss = null;
    this._drawn = -1;
    this._root?.classList.remove('show');
    this._line?.classList.remove('show');
  }
}
