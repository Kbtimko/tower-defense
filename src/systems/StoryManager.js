import { dueStoryPanels } from './storyQueue.js';

export class StoryManager {
  constructor(panels) {
    this._panels    = panels;
    this._onDismiss = null;

    const btn = document.getElementById('story-dismiss');
    if (btn) {
      btn.addEventListener('click', () => {
        // Read before hiding: hideBanner() clears the callback, and a callback that
        // chains showBanner() must re-arm the banner rather than be wiped afterwards.
        const onDismiss = this._onDismiss;
        this.hideBanner();
        if (onDismiss) onDismiss();
      });
    }

    // Starts hidden, so it must not be a tab stop before the first banner shows.
    const banner = document.getElementById('story-banner');
    if (banner && !banner.classList.contains('visible')) banner.setAttribute('inert', '');
  }

  getPanelForWave(storyKey, waveNum) {
    return this._panels[storyKey]?.waves?.[waveNum] ?? null;
  }

  getDuePanels(storyKey, throughWave, shown) {
    return dueStoryPanels(this._panels, storyKey, throughWave, shown);
  }

  showBanner(panel, onDismiss) {
    this._onDismiss = onDismiss;
    document.getElementById('story-headline').textContent = panel.headline;
    document.getElementById('story-body').textContent     = panel.body;
    const banner = document.getElementById('story-banner');
    banner.removeAttribute('inert');
    banner.classList.add('visible');
  }

  hideBanner() {
    // A hide that is not a dismiss (e.g. a send) abandons the sequence, so its
    // callback must not fire later from the still-clickable ✕.
    this._onDismiss = null;
    const banner = document.getElementById('story-banner');
    banner.classList.remove('visible');
    // Off-screen but still focusable without this, so Tab would land on a hidden ✕.
    banner.setAttribute('inert', '');
  }
}
