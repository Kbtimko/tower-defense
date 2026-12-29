import { SPRITE_VARIANTS } from './spriteVariants.js';
import { SPRITE_2X } from './sprite2x.js';
import { TOWER_ART } from './towerArt.js';
import { UNIT_ART } from './unitArt.js';
import { ENEMY_ART } from './enemyArt.js';
import { resolveManifest } from '../systems/spriteResolution.js';
import { getRenderScale } from '../systems/renderScale.js';

// Declarative entity-art manifest. Tunables live here (no Phaser import).
//
// Each entry maps an entity category+type to per-state art. A state is either:
//   single image:  { path }
//   spritesheet:   { path, frameWidth, frameHeight, frames, frameRate }
// Looping states (idle/move) repeat forever; one-shot states (attack/death)
// play once. Texture keys are DERIVED, not stored — see spriteKeys.js
// (sprite-<category>-<type>-<state>).
//
// This ships EMPTY: no art is committed in sub-project (a), so every lookup
// falls back to the entity's Graphics drawing. Adding art = drop the PNG under
// assets/sprites/ + add one entry here (see assets/sprites/PROMPTS.md).
//
// `ground` is the art's measured silhouette for the contact shadow (1.2),
// measured on the NORMALIZED sheets (outline included) — scripts/art/normalize.py
// prints fresh values on every run:
// footY = lowest opaque pixel (alpha > 32) below the anchor across the first
// state's frames, width = median silhouette width, both x `scale` in display
// px. Measured from the cell, not assumed from it — a 96px cell can hold a
// 36px-wide tower. Re-measure whenever a sheet or its scale changes.
//
// Example entry shape (kept as a comment until real art lands):
//   {
//     category: 'enemy', type: 'drone',
//     scale: 1, anchor: { x: 0.5, y: 0.5 }, baseFacing: 'right',
//     states: {
//       move:  { path: 'assets/sprites/enemies/drone_move.png',
//                frameWidth: 48, frameHeight: 48, frames: 6, frameRate: 10 },
//       death: { path: 'assets/sprites/enemies/drone_death.png',
//                frameWidth: 48, frameHeight: 48, frames: 5, frameRate: 12 },
//     },
//   },
//
// Tier variants (#49): an entry may also declare per-tier art, keyed t2, t3,
// t4a or t4b. BootScene loads each declared state under
// sprite-<category>-<type>-<state>-<variant>; scale/anchor/ground override
// the entry's own for that variant. Variants are declared in the generated
// spriteVariants.js (written by `npm run art:apply`), merged in below —
// declaring one whose PNG is missing logs a boot 404, which fails captures.
//   variants: {
//     t4a: { scale?, anchor?, ground?,
//            states: { idle: { path, frameWidth, frameHeight, frames, frameRate } } },
//   },
const BASE_SPRITE_MANIFEST = [
  // Veth Brute — ground, def.radius 11. Blender-rendered from three views (scripts/blender/brute.py):
  // rows are side, down and up; left is the side view mirrored.
  {
    category: 'enemy', type: 'brute', baseFacing: 'right',
    scale: 1, anchor: { x: 0.5, y: 0.5625 }, directions: 3,
    ground: { footY: 24, width: 44 },
    body: { width: 46, height: 70 }, // what the HP bar clears; the cell is mostly air
    states: {
      // 12 fps plants the knuckles: one cycle covers ~32 px at the brute's 38 px/s.
      move:   { path: 'assets/sprites/enemies/brute3d_move.png',
                frameWidth: 96, frameHeight: 96, frames: 10, frameRate: 12, rows: 3 },
      attack: { path: 'assets/sprites/enemies/brute3d_attack.png',
                frameWidth: 96, frameHeight: 96, frames: 9, frameRate: 11, rows: 3, hit: 5 },
      death:  { path: 'assets/sprites/enemies/brute3d_death.png',
                frameWidth: 96, frameHeight: 96, frames: 9, frameRate: 12, rows: 3 },
    },
  },
  // The other enemies live in enemyArt.js; towers in towerArt.js; heroes, soldiers and the sentry in unitArt.js.
];

// Tier-variant art is declared in the GENERATED spriteVariants.js (written by
// the art apply step) so the hand-written manifest above never needs editing.
// Pure: returns new entries for matches, never mutates the input.
export function mergeVariants(manifest, variants) {
  return manifest.map(entry => {
    const extra = variants[`${entry.category}/${entry.type}`];
    return extra ? { ...entry, variants: { ...entry.variants, ...extra } } : entry;
  });
}

// The 1x manifest, kept for tooling (asset check, art:apply, normalize via node).
// Runtime code must use spriteManifest() / getSpriteConfig so render scale 2 resolves
// to the @2x sheets; reading this directly would silently pin the game to 1x art.
export const SPRITE_MANIFEST = [...mergeVariants(BASE_SPRITE_MANIFEST, SPRITE_VARIANTS), ...ENEMY_ART, ...TOWER_ART, ...UNIT_ART];

// The manifest the runtime loads and reads. Resolved at call time because
// main.js sets the render scale AFTER this module is imported; memoised per k so
// callers get a stable array (and the same entry objects) within a scale.
const resolvedByScale = new Map();
export function spriteManifest() {
  const k = getRenderScale();
  if (!resolvedByScale.has(k)) {
    resolvedByScale.set(k, resolveManifest(SPRITE_MANIFEST, k, p => SPRITE_2X.has(p)));
  }
  return resolvedByScale.get(k);
}

// Look up the manifest entry for an entity, or null if none is registered.
export function getSpriteConfig(category, type) {
  return spriteManifest().find(e => e.category === category && e.type === type) ?? null;
}
