// Boot progress, drawn on the canvas so it scales with FIT like the game.
// Colours follow docs/art-bible.md (panel navy, cyan-teal accent).

import { FONTS, PALETTE } from '../data/theme.js';
import { hexToInt } from './theme.js';
import { CANVAS_WIDTH, WORLD_HEIGHT } from '../data/layout.js';
import { applyWorldCamera } from '../systems/worldCamera.js';
import { getRenderScale } from '../systems/renderScale.js';
import { addText } from './hiDpiText.js';

export function loadingLabel(progress) {
  const p = Number.isFinite(progress) ? Math.max(0, Math.min(1, progress)) : 0;
  return `Loading ${Math.round(p * 100)}%`;
}

// Long enough that a healthy boot (2-3 s) never shows it.
export const SLOW_NOTE_AFTER_MS = 6000;

const BAR_W = 420;
const BAR_H = 10;

export function attachLoadingBar(scene) {
  // Logical px: the camera zooms by k, so the bar is laid out the same at any k.
  applyWorldCamera(scene.cameras.main, { x: 0, y: 0, width: CANVAS_WIDTH, height: WORLD_HEIGHT }, getRenderScale());
  const width = CANVAS_WIDTH;
  const x = (width - BAR_W) / 2;
  const y = WORLD_HEIGHT / 2;
  const gfx = scene.add.graphics();
  const label = addText(scene, width / 2, y - 22, loadingLabel(0), {
    fontFamily: FONTS.body, fontSize: '16px', color: PALETTE.accent,
  }).setOrigin(0.5);

  const note = addText(scene, width / 2, y + BAR_H + 20, 'Slow connection, still loading…', {
    fontFamily: FONTS.body, fontSize: '14px', color: PALETTE.text,
  }).setOrigin(0.5).setVisible(false);
  // A page timer: the scene's own clock does not run until preload is over.
  const noteTimer = setTimeout(() => note.setVisible(true), SLOW_NOTE_AFTER_MS);

  const draw = (p) => {
    gfx.clear();
    gfx.fillStyle(hexToInt(PALETTE.panel), 1).fillRect(x, y, BAR_W, BAR_H);
    gfx.lineStyle(1, hexToInt(PALETTE.panelEdge), 1).strokeRect(x, y, BAR_W, BAR_H);
    gfx.fillStyle(hexToInt(PALETTE.accent), 1).fillRect(x, y, BAR_W * Math.max(0, Math.min(1, p)), BAR_H);
    label.setText(loadingLabel(p));
  };
  draw(0);
  scene.load.on('progress', draw);
  scene.load.once('complete', () => {
    scene.load.off('progress', draw);
    clearTimeout(noteTimer);
    gfx.destroy();
    label.destroy();
    note.destroy();
  });
}
