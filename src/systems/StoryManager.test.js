import { StoryManager } from './StoryManager.js';

const PANELS = {
  map_a: {
    waves: {
      3: { headline: 'Wave 3 headline', body: 'Wave 3 body' },
    },
    unlock: { headline: 'Unlock headline', body: 'Unlock body' },
  },
};

function buildBannerDOM() {
  const banner   = document.createElement('div');
  banner.id      = 'story-banner';
  const headline = document.createElement('div');
  headline.id    = 'story-headline';
  const body     = document.createElement('div');
  body.id        = 'story-body';
  const btn      = document.createElement('button');
  btn.id         = 'story-dismiss';
  banner.append(headline, body, btn);
  document.body.replaceChildren(banner);
}

beforeEach(buildBannerDOM);

describe('StoryManager', () => {
  it('getPanelForWave returns correct panel for valid storyKey and wave', () => {
    const sm = new StoryManager(PANELS);
    expect(sm.getPanelForWave('map_a', 3)).toEqual({ headline: 'Wave 3 headline', body: 'Wave 3 body' });
  });

  it('getPanelForWave returns null for wave number with no panel', () => {
    const sm = new StoryManager(PANELS);
    expect(sm.getPanelForWave('map_a', 5)).toBeNull();
  });

  it('getPanelForWave returns null for unknown storyKey', () => {
    const sm = new StoryManager(PANELS);
    expect(sm.getPanelForWave('unknown_key', 3)).toBeNull();
  });

  it('getDuePanels delegates to the panels it was built with', () => {
    const sm = new StoryManager(PANELS);
    expect(sm.getDuePanels('map_a', 5, new Set())).toEqual([{ wave: 3, panel: PANELS.map_a.waves[3] }]);
    expect(sm.getDuePanels('map_a', 5, new Set([3]))).toEqual([]);
  });
});

describe('StoryManager banner dismiss (#78)', () => {
  const P1 = { headline: 'One', body: 'first' };
  const P2 = { headline: 'Two', body: 'second' };
  const banner = () => document.getElementById('story-banner');
  const dismiss = () => document.getElementById('story-dismiss').click();

  it('a dismiss hides the banner and calls its callback once', () => {
    const sm = new StoryManager(PANELS);
    const cb = vi.fn();
    sm.showBanner(P1, cb);
    dismiss();
    expect(cb).toHaveBeenCalledTimes(1);
    expect(banner().classList.contains('visible')).toBe(false);
  });

  it('a callback that shows the next banner re-arms it', () => {
    const sm = new StoryManager(PANELS);
    const second = vi.fn();
    sm.showBanner(P1, () => sm.showBanner(P2, second));
    dismiss();
    expect(banner().classList.contains('visible')).toBe(true);
    expect(document.getElementById('story-headline').textContent).toBe('Two');
    expect(banner().hasAttribute('inert')).toBe(false);
    dismiss();
    expect(second).toHaveBeenCalledTimes(1);
  });

  it('a hide that is not a dismiss (a send) leaves no callback for the ✕', () => {
    const sm = new StoryManager(PANELS);
    const cb = vi.fn();
    sm.showBanner(P1, cb);
    sm.hideBanner();
    dismiss();
    expect(cb).not.toHaveBeenCalled();
  });

  it('a second activation of the ✕ after a dismiss does nothing', () => {
    const sm = new StoryManager(PANELS);
    const cb = vi.fn();
    sm.showBanner(P1, cb);
    dismiss();
    dismiss();
    expect(cb).toHaveBeenCalledTimes(1);
  });

  it('is inert while hidden and not while shown', () => {
    const sm = new StoryManager(PANELS);
    expect(banner().hasAttribute('inert')).toBe(true);
    sm.showBanner(P1, () => {});
    expect(banner().hasAttribute('inert')).toBe(false);
    sm.hideBanner();
    expect(banner().hasAttribute('inert')).toBe(true);
  });

  it('does not make an already visible banner inert on construction', () => {
    banner().classList.add('visible');
    new StoryManager(PANELS);
    expect(banner().hasAttribute('inert')).toBe(false);
  });
});
