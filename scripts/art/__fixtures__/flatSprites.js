// Two towers as flat one-strip sheets, in sprites.js's own layout. The FLUX pipeline
// (jobs, review, apply) works on flat sheets; the shipped towers are Blender atlases, so
// its tests bring their own. applyExec also edits this file's text, hence the real layout.
export const SPRITE_MANIFEST = [
  {
    category: 'tower', type: 'cannon',
    scale: 0.65, anchor: { x: 0.5, y: 0.5 }, baseFacing: 'right',
    ground: { footY: 18.2, width: 35.8 },
    states: {
      idle:   { path: 'assets/sprites/towers/cannon_idle.png',
                frameWidth: 64, frameHeight: 64, frames: 1 },
      attack: { path: 'assets/sprites/towers/cannon_attack.png',
                frameWidth: 64, frameHeight: 64, frames: 5, frameRate: 14 },
    },
  },
  {
    category: 'tower', type: 'archer',
    scale: 0.78, anchor: { x: 0.5, y: 0.5 }, baseFacing: 'right',
    ground: { footY: 32.0, width: 37.4 },
    states: {
      idle:   { path: 'assets/sprites/towers/archer_idle.png',
                frameWidth: 96, frameHeight: 96, frames: 1 },
      attack: { path: 'assets/sprites/towers/archer_attack.png',
                frameWidth: 96, frameHeight: 96, frames: 5, frameRate: 14 },
    },
  },
  // One Blender-made sprite, which the pipeline must refuse.
  { category: 'enemy', type: 'brute', directions: 3, states: {} },
];

export const getSpriteConfig = (category, type) =>
  SPRITE_MANIFEST.find(e => e.category === category && e.type === type) ?? null;
