import { describe, it, expect, beforeEach, vi } from 'vitest';
import { CodexOverlay } from './CodexOverlay.js';
import { buildCatalog } from '../systems/codexCatalog.js';
import { HERO_ORDER } from '../data/heroes.js';
import { TOWER_DEFS } from '../data/towers.js';
import { ENEMY_DEFS } from '../data/enemies.js';
import { describeEnemy } from '../systems/entityDescriptors.js';

const FRESH = { reachedMapIds: [0], unlockedHeroIds: ['rael'] };
const ALL   = { reachedMapIds: [0,1,2,3,4,5,6,7,8,9], unlockedHeroIds: [...HERO_ORDER] };

function setupDom() {
  document.body.replaceChildren();
  const overlay = document.createElement('div');
  overlay.id = 'codex-overlay';
  overlay.style.display = 'none';
  const tabs = document.createElement('div');
  tabs.id = 'codex-tabs';
  for (const t of ['towers', 'heroes', 'enemies']) {
    const b = document.createElement('button');
    b.className = 'codex-tab';
    b.dataset.tab = t;
    tabs.appendChild(b);
  }
  const list   = document.createElement('div'); list.id   = 'codex-list';
  const detail = document.createElement('div'); detail.id = 'codex-detail';
  const close  = document.createElement('button'); close.id = 'codex-close';
  overlay.append(tabs, list, detail, close);
  document.body.appendChild(overlay);
  return { overlay, tabs, list, detail, close };
}

describe('CodexOverlay', () => {
  let dom, codex;
  beforeEach(() => { dom = setupDom(); codex = new CodexOverlay(); });

  it('opens on the towers tab and lists all six towers', () => {
    codex.open(buildCatalog(ALL));
    expect(dom.overlay.style.display).toBe('flex');
    // Derived, not hardcoded: a hardcoded 6 would silently stop catching a
    // new tower being added without a codex entry.
    expect(dom.list.querySelectorAll('.codex-entry').length).toBe(Object.keys(TOWER_DEFS).length);
    // Entries are built in JS, so the kit button class rides in className (3.1).
    expect(dom.list.querySelectorAll('.codex-entry:not(.ui-btn)').length).toBe(0);
  });

  it('switches tabs', () => {
    codex.open(buildCatalog(ALL));
    dom.tabs.querySelector('[data-tab="enemies"]').dispatchEvent(new Event('click', { bubbles: true }));
    expect(dom.list.querySelectorAll('.codex-entry').length).toBe(Object.keys(ENEMY_DEFS).length);
    expect(dom.list.textContent).toContain('Veth Drone');
  });

  // The decision: dim, tag, but never hide or disable.
  it('dims unencountered entries but keeps them readable and clickable', () => {
    codex.open(buildCatalog(FRESH));
    dom.tabs.querySelector('[data-tab="enemies"]').dispatchEvent(new Event('click', { bubbles: true }));
    const entries = [...dom.list.querySelectorAll('.codex-entry')];
    const titan = entries.find(e => e.textContent.includes('Titan'));
    expect(titan.classList.contains('codex-unseen')).toBe(true);
    expect(titan.textContent).toContain('Veth Titan');
    expect(titan.disabled).toBeFalsy();
    titan.dispatchEvent(new Event('click', { bubbles: true }));
    expect(dom.detail.textContent).toContain('Veth Titan');
  });

  it('tags an unseen enemy as not yet encountered in the detail pane, not just the list', () => {
    codex.open(buildCatalog(FRESH));
    dom.tabs.querySelector('[data-tab="enemies"]').dispatchEvent(new Event('click', { bubbles: true }));
    const titan = [...dom.list.querySelectorAll('.codex-entry')].find(e => e.textContent.includes('Titan'));
    titan.dispatchEvent(new Event('click', { bubbles: true }));
    expect(dom.detail.textContent).toContain('Not yet encountered');
  });

  it('shows the unlock requirement in the detail pane for a locked hero', () => {
    codex.open(buildCatalog(FRESH));
    dom.tabs.querySelector('[data-tab="heroes"]').dispatchEvent(new Event('click', { bubbles: true }));
    const engineer = [...dom.list.querySelectorAll('.codex-entry')].find(e => e.textContent.includes('Engineer'));
    engineer.dispatchEvent(new Event('click', { bubbles: true }));
    expect(dom.detail.textContent).toContain('Clear Map 3 to unlock');
  });

  it('marks nothing unseen at full progress', () => {
    codex.open(buildCatalog(ALL));
    dom.tabs.querySelector('[data-tab="heroes"]').dispatchEvent(new Event('click', { bubbles: true }));
    expect(dom.list.querySelectorAll('.codex-unseen').length).toBe(0);
  });

  it('shows the selected entry detail with stats', () => {
    codex.open(buildCatalog(ALL));
    dom.tabs.querySelector('[data-tab="enemies"]').dispatchEvent(new Event('click', { bubbles: true }));
    const brute = [...dom.list.querySelectorAll('.codex-entry')].find(e => e.textContent.includes('Brute'));
    brute.dispatchEvent(new Event('click', { bubbles: true }));
    // Derived from balance data, not a bare '120' literal (which would also
    // be a weak substring match against unrelated text).
    expect(dom.detail.textContent).toContain(String(ENEMY_DEFS.brute.hp));
  });

  // The actual bug: Dax, Vex and Mira are heroes, not towers, and a flat
  // comma list gave a player no way to tell them apart from Mage/Cannon/etc.
  it('distinguishes hero counters from tower counters in an enemy matchup line', () => {
    codex.open(buildCatalog(ALL));
    dom.tabs.querySelector('[data-tab="enemies"]').dispatchEvent(new Event('click', { bubbles: true }));
    const titanBtn = [...dom.list.querySelectorAll('.codex-entry')].find(e => e.textContent.includes('Titan'));
    titanBtn.dispatchEvent(new Event('click', { bubbles: true }));

    const { vulnerableTo } = describeEnemy('titan');
    const towerNames = vulnerableTo.filter(e => e.kind === 'tower').map(e => e.name);
    const heroNames  = vulnerableTo.filter(e => e.kind === 'hero').map(e => e.name);
    // Guards the regression: this only proves the fix if Titan actually has
    // a hero among its counters (it does — Dax).
    expect(heroNames.length).toBeGreaterThan(0);

    expect(dom.detail.textContent).toContain(`Weak to: ${towerNames.join(', ')} (heroes: ${heroNames.join(', ')})`);
  });

  it('renders the tier ladder for a tower', () => {
    codex.open(buildCatalog(ALL));
    const archer = [...dom.list.querySelectorAll('.codex-entry')].find(e => e.textContent.includes('Archer'));
    archer.dispatchEvent(new Event('click', { bubbles: true }));
    expect(dom.detail.textContent).toContain('Eagle Eye');
    expect(dom.detail.textContent).toContain('Marksman');
  });

  // Ice is the only tower whose tiers vary slow rather than (or in addition
  // to) damage/range; Deep Freeze and Blizzard have no passiveEffect text to
  // fall back on, so without a dedicated slow row those upgrades would look
  // like they do nothing for your freeze build.
  it('shows the slow percentage on ice tier rows', () => {
    codex.open(buildCatalog(ALL));
    const ice = [...dom.list.querySelectorAll('.codex-entry')].find(e => e.textContent.includes('Ice'));
    ice.dispatchEvent(new Event('click', { bubbles: true }));
    expect(dom.detail.textContent).toContain(`Slows to ${Math.round(TOWER_DEFS.ice.tier2.slow * 100)}% speed`);
    expect(dom.detail.textContent).toContain(`Slows to ${Math.round(TOWER_DEFS.ice.tier3.slow * 100)}% speed`);
  });

  // `slow` is a speed multiplier (0.7 = a 30% slow); "Slow: 70%" read as the
  // opposite of the tower card's own wording.
  const tierRow = (towerName, label) => {
    codex.open(buildCatalog(ALL));
    const entry = [...dom.list.querySelectorAll('.codex-entry')].find(e => e.textContent.includes(towerName));
    entry.dispatchEvent(new Event('click', { bubbles: true }));
    return [...dom.detail.querySelectorAll('.codex-tier')].find(r => r.textContent.includes(label)).textContent;
  };

  it('words a slow multiplier as the speed it leaves, not "Slow: N%"', () => {
    const row = tierRow('Mage', TOWER_DEFS.mage.tier4B.label);
    expect(row).toContain(`Slows to ${Math.round(TOWER_DEFS.mage.tier4B.slow * 100)}% speed`);
    expect(row).not.toContain('Slow:');
  });

  it('does not list "0 splash" on a tier that sets splashRadius to 0', () => {
    expect(TOWER_DEFS.cannon.tier4B.splashRadius).toBe(0);
    expect(tierRow('Cannon', TOWER_DEFS.cannon.tier4B.label)).not.toContain('splash');
  });

  // The barracks deals 0 damage; a blank damage row would read as a bug.
  it('renders soldier stats for the barracks instead of a damage row', () => {
    codex.open(buildCatalog(ALL));
    const b = [...dom.list.querySelectorAll('.codex-entry')].find(e => e.textContent.includes('Barracks'));
    b.dispatchEvent(new Event('click', { bubbles: true }));
    expect(dom.detail.textContent.toLowerCase()).toContain('soldier');
    expect(dom.detail.textContent).not.toMatch(/Damage:\s*0\b/);
  });

  it('renders hero abilities on a hero entry', () => {
    codex.open(buildCatalog(ALL));
    dom.tabs.querySelector('[data-tab="heroes"]').dispatchEvent(new Event('click', { bubbles: true }));
    const rael = [...dom.list.querySelectorAll('.codex-entry')].find(e => e.textContent.includes('Rael'));
    rael.dispatchEvent(new Event('click', { bubbles: true }));
    expect(dom.detail.textContent).toContain('Overcharge');
    expect(dom.detail.textContent).toContain('EMP Pulse');
  });

  it('opens directly on a requested tab and entry', () => {
    codex.open(buildCatalog(ALL), { initialTab: 'enemies', initialEntry: 'phantom' });
    expect(dom.detail.textContent).toContain('Veth Phantom');
  });

  it('closes on the close button, on backdrop click, and on Escape', () => {
    codex.open(buildCatalog(ALL));
    dom.close.dispatchEvent(new Event('click', { bubbles: true }));
    expect(dom.overlay.style.display).toBe('none');

    codex.open(buildCatalog(ALL));
    dom.overlay.dispatchEvent(new Event('click', { bubbles: true }));
    expect(dom.overlay.style.display).toBe('none');

    codex.open(buildCatalog(ALL));
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(dom.overlay.style.display).toBe('none');
  });

  const pressAndRelease = (from) => {
    from.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    dom.overlay.dispatchEvent(new Event('click', { bubbles: true }));
  };

  // Selecting text and releasing outside the panel clicks the overlay.
  it('stays open when a press starting inside the panel is released on the backdrop', () => {
    codex.open(buildCatalog(ALL));
    pressAndRelease(dom.detail);
    expect(dom.overlay.style.display).toBe('flex');
  });

  it('closes on a press that starts on the backdrop', () => {
    codex.open(buildCatalog(ALL));
    pressAndRelease(dom.detail);
    pressAndRelease(dom.overlay);
    expect(dom.overlay.style.display).toBe('none');
  });

  it('forgets an inside press from before it was reopened', () => {
    codex.open(buildCatalog(ALL));
    dom.detail.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    codex.close();

    codex.open(buildCatalog(ALL));
    dom.overlay.dispatchEvent(new Event('click', { bubbles: true }));

    expect(dom.overlay.style.display).toBe('none');
  });

  it('calls onClose when it closes', () => {
    let closed = 0;
    codex.open(buildCatalog(ALL), { onClose: () => closed++ });
    codex.close();
    expect(closed).toBe(1);
  });

  // close() already sets display to 'none', so asserting 'none' after firing
  // a post-close event can't tell "listener removed" from "listener leaked
  // but harmless" — it would pass even if close() forgot _teardown()
  // entirely. Force the visible state back on before each dispatch (the
  // pattern WavePreviewPopover's destroy test uses) so a leaked listener
  // would show up as unwanted state churn.
  it('removes every listener on close', () => {
    codex.open(buildCatalog(ALL));
    codex.close();

    const forceOpen = () => { dom.overlay.style.display = 'flex'; };

    forceOpen();
    dom.close.dispatchEvent(new Event('click', { bubbles: true }));
    expect(dom.overlay.style.display).toBe('flex');

    forceOpen();
    dom.overlay.dispatchEvent(new Event('click', { bubbles: true }));
    expect(dom.overlay.style.display).toBe('flex');

    forceOpen();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(dom.overlay.style.display).toBe('flex');
  });

  it('is idempotent when opened twice', () => {
    codex.open(buildCatalog(ALL));
    codex.open(buildCatalog(ALL));
    expect(dom.list.querySelectorAll('.codex-entry').length).toBe(Object.keys(TOWER_DEFS).length);
  });

  // _renderList reruns on every tab switch and rebinds one click listener
  // per entry button. Those buttons are discarded by replaceChildren, so a
  // stale listener can't fire through the live DOM — but this project has
  // already shipped one listener leak that doubled enemy spawns on replay,
  // so prove teardown actually happens rather than assume it from the code.
  it('does not leave a stale listener on a discarded entry button after a tab switch', () => {
    codex.open(buildCatalog(ALL));
    const staleArcherBtn = [...dom.list.querySelectorAll('.codex-entry')].find(e => e.textContent.includes('Archer'));
    dom.tabs.querySelector('[data-tab="enemies"]').dispatchEvent(new Event('click', { bubbles: true }));
    staleArcherBtn.dispatchEvent(new Event('click', { bubbles: true }));
    expect(dom.detail.textContent).not.toContain('Archer');
  });

  // Design decision: every entry is always listed (dim, never hidden), so a
  // genuinely empty tab only happens for a malformed/partial catalog. Cover
  // it anyway rather than let the list silently render blank.
  it('shows an empty-state message instead of a blank list for an empty tab', () => {
    expect(() => codex.open({ towers: [], heroes: [], enemies: [] })).not.toThrow();
    expect(dom.list.querySelector('.codex-empty')).toBeTruthy();
    expect(dom.detail.textContent).toBe('');
  });

  it('does not throw when opened with a null catalog', () => {
    expect(() => codex.open(null)).not.toThrow();
    expect(dom.list.querySelector('.codex-empty')).toBeTruthy();
  });

  it('close() before open() does not throw, and neither does operating with no codex markup in the DOM', () => {
    document.body.replaceChildren();
    const bare = new CodexOverlay();
    expect(() => bare.close()).not.toThrow();
    expect(() => bare.open(buildCatalog(ALL))).not.toThrow();
    expect(() => bare.close()).not.toThrow();
  });
});

describe('CodexOverlay enemy ability (#101)', () => {
  const detailOf = (name) => {
    const dom = setupDom();
    const codex = new CodexOverlay();
    codex.open(buildCatalog(ALL), { initialTab: 'enemies' });
    [...dom.list.querySelectorAll('.codex-entry')].find(e => e.textContent.includes(name))
      .dispatchEvent(new Event('click', { bubbles: true }));
    const lines = [...dom.detail.children].map(el => el.textContent);
    codex.close();
    return lines;
  };

  it('shows the heal line after the stats and before the matchups', () => {
    const lines = detailOf('Mender');
    const at = lines.indexOf(describeEnemy('mender').ability);
    expect(at).toBe(lines.indexOf('Matchups') - 1);
    expect(lines[at - 1]).toContain('Bounty');
  });

  it('adds no line for an enemy without an ability', () => {
    const lines = detailOf('Brute');
    expect(lines[lines.indexOf('Matchups') - 1]).toContain('Bounty');
  });
});

// #127: the Codex over a level.
describe('CodexOverlay in a level (#127)', () => {
  let dom, codex, hud, inner, rail;
  beforeEach(() => {
    dom = setupDom();
    hud = document.createElement('div');
    hud.id = 'hud-layer';
    rail = document.createElement('button');
    hud.appendChild(rail);
    inner = document.createElement('div');
    inner.id = 'codex-overlay-inner';
    inner.tabIndex = -1;
    dom.overlay.appendChild(inner);
    document.body.appendChild(hud);
    codex = new CodexOverlay();
    rail.focus();
  });

  const CLOSERS = [
    ['the close button', () => dom.close.click()],
    ['Escape', () => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))],
    ['the backdrop', () => dom.overlay.click()],
  ];

  it.each(CLOSERS)('holds the HUD inert and takes focus until %s closes it', (_name, shut) => {
    codex.open(buildCatalog(ALL), { inLevel: true });
    expect(hud.hasAttribute('inert')).toBe(true);
    expect(document.activeElement).toBe(inner);

    shut();

    expect(dom.overlay.style.display).toBe('none');
    expect(hud.hasAttribute('inert')).toBe(false);
  });

  it('leaves focus and the HUD alone outside a level', () => {
    codex.open(buildCatalog(ALL));

    expect(hud.hasAttribute('inert')).toBe(false);
    expect(document.activeElement).toBe(rail);
  });

  it('close({ notify: false }) drops onClose for good', () => {
    const onClose = vi.fn();
    codex.open(buildCatalog(ALL), { inLevel: true, onClose });

    codex.close({ notify: false });
    codex.open(buildCatalog(ALL));
    codex.close();

    expect(onClose).not.toHaveBeenCalled();
  });

  it('isOpen follows open and close', () => {
    expect(codex.isOpen).toBe(false);
    codex.open(buildCatalog(ALL));
    expect(codex.isOpen).toBe(true);
    codex.close();
    expect(codex.isOpen).toBe(false);
  });
});
