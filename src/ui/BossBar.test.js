import { describe, it, expect, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { BossBar } from './BossBar.js';
import { ENEMY_DEFS } from '../data/enemies.js';
import { BOSS_LINES } from '../data/story.js';

const $ = id => document.getElementById(id);
const queen = () => ({ def: ENEMY_DEFS.overmind, hp: 1000, maxHp: 1000, phase: 0, dead: false });
const up = () => $('boss-bar').classList.contains('show');

describe('BossBar', () => {
  beforeEach(() => {
    // The shipped markup, so an id renamed in index.html fails here.
    document.body.innerHTML = readFileSync('index.html', 'utf8').match(/<div id="boss-bar"[\s\S]*?\n    <\/div>/)[0];
  });

  it('shows her name, with one mark where each later phase begins', () => {
    const bar = new BossBar();
    bar.show(queen());
    bar.show(queen()); // a retry must not double the marks
    expect(up()).toBe(true);
    expect($('boss-bar-name').textContent).toBe('Veth Overmind');
    expect([...$('boss-bar-track').querySelectorAll('i')].map(m => m.style.left)).toEqual(['65%', '30%']);
  });

  it('follows her health and phase, and goes when she dies', () => {
    const bar = new BossBar(), q = queen();
    bar.show(q);
    Object.assign(q, { hp: 250, phase: 2 });
    bar.update();
    expect($('boss-bar-fill').style.transform).toBe('scaleX(0.25)');
    expect($('boss-bar').dataset.phase).toBe('2');
    Object.assign(q, { hp: 0, dead: true });
    bar.update();
    expect($('boss-bar-fill').style.transform).toBe('scaleX(0)');
    expect(up()).toBe(false);
  });

  it('says a line in the speaker\'s name, and nothing for a phase without one', () => {
    const bar = new BossBar();
    bar.say(BOSS_LINES.overmind[1]);
    expect($('boss-bar-line').textContent).toMatch(/^Commander Rael: Shell's cracked/);
    expect($('boss-bar-line').classList.contains('show')).toBe(true);
    bar.hide();
    bar.say(BOSS_LINES.overmind[2]);
    expect($('boss-bar-line').classList.contains('show')).toBe(false);
  });

  it('hide takes down the bar and the line, for a level left mid-fight', () => {
    const bar = new BossBar();
    bar.show(queen());
    bar.say(BOSS_LINES.overmind[1]);
    bar.hide();
    expect(up()).toBe(false);
    expect($('boss-bar-line').classList.contains('show')).toBe(false);
  });
});
