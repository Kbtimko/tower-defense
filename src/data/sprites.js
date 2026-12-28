import { SPRITE_VARIANTS } from './spriteVariants.js';
import { SPRITE_2X } from './sprite2x.js';
import { withPilotSprites } from './pilotArt.js';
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
// Soldier tier keys a manifest doesn't fill are generated at boot by
// recolouring the base sheets (src/systems/soldierTierTextures.js); declared
// art that loaded always wins over the generated copy.
const BASE_SPRITE_MANIFEST = [
  // Veth Drone — ground, def.radius 9. The 64px cell renders at ~38px. That is
  // deliberately larger than the Graphics circle it replaced: at the original
  // ~27px a drone read as an indistinct speck next to 52-99px towers.
  // Move frames are one reference cutout under a bob/rock transform,
  // so the creature is pixel-identical across the loop (see PROMPTS.md).
  {
    category: 'enemy', type: 'drone',
    scale: 0.59, anchor: { x: 0.5, y: 0.5 }, baseFacing: 'right',
    ground: { footY: 17.7, width: 32.2 },
    states: {
      move:  { path: 'assets/sprites/enemies/drone_move.png',
               frameWidth: 64, frameHeight: 64, frames: 8, frameRate: 12 },
      death: { path: 'assets/sprites/enemies/drone_death.png',
               frameWidth: 64, frameHeight: 64, frames: 6, frameRate: 14 },
    },
  },
  // Veth Skitter — ground, def.radius 7. Fast, so the smallest footprint.
  {
    category: 'enemy', type: 'skitter',
    scale: 0.52, anchor: { x: 0.5, y: 0.5 }, baseFacing: 'right',
    ground: { footY: 16.1, width: 26.0 },
    states: {
      move:  { path: 'assets/sprites/enemies/skitter_move.png',
               frameWidth: 64, frameHeight: 64, frames: 8, frameRate: 16 },
      death: { path: 'assets/sprites/enemies/skitter_death.png',
               frameWidth: 64, frameHeight: 64, frames: 6, frameRate: 16 },
    },
  },
  // Veth Brute — ground, def.radius 11. Slow and heavy, so the gait is slower.
  {
    category: 'enemy', type: 'brute',
    scale: 0.91, anchor: { x: 0.5, y: 0.5 }, baseFacing: 'right',
    ground: { footY: 27.3, width: 32.8 },
    states: {
      move:  { path: 'assets/sprites/enemies/brute_move.png',
               frameWidth: 64, frameHeight: 64, frames: 8, frameRate: 9 },
      death: { path: 'assets/sprites/enemies/brute_death.png',
               frameWidth: 64, frameHeight: 64, frames: 6, frameRate: 12 },
    },
  },
  // Veth Mender — ground, def.radius 10. Borrows the brute's sheets, smaller and
  // tinted, until it has art of its own. `ground` is the brute's shrunk by 0.75/0.91.
  {
    category: 'enemy', type: 'mender',
    scale: 0.75, tint: 0x6effaa, anchor: { x: 0.5, y: 0.5 }, baseFacing: 'right',
    ground: { footY: 22.5, width: 27.0 },
    states: {
      move:  { path: 'assets/sprites/enemies/brute_move.png',
               frameWidth: 64, frameHeight: 64, frames: 8, frameRate: 9 },
      death: { path: 'assets/sprites/enemies/brute_death.png',
               frameWidth: 64, frameHeight: 64, frames: 6, frameRate: 12 },
    },
  },
  // Veth Colossus — ground, def.radius 16. 96px cell: a bigger creature needs
  // more source pixels than a 64px cell leaves it.
  {
    category: 'enemy', type: 'colossus',
    scale: 0.56, anchor: { x: 0.5, y: 0.5 }, baseFacing: 'right',
    ground: { footY: 25.8, width: 41.7 },
    states: {
      move:  { path: 'assets/sprites/enemies/colossus_move.png',
               frameWidth: 96, frameHeight: 96, frames: 8, frameRate: 8 },
      death: { path: 'assets/sprites/enemies/colossus_death.png',
               frameWidth: 96, frameHeight: 96, frames: 6, frameRate: 11 },
    },
  },
  // Veth Phantom — FLYING, def.radius 9. Built with hover (no gait rock): a
  // flyer should bob without footfalls.
  {
    category: 'enemy', type: 'phantom',
    scale: 0.58, anchor: { x: 0.5, y: 0.5 }, baseFacing: 'right',
    ground: { footY: 15.1, width: 31.3 },
    states: {
      move:  { path: 'assets/sprites/enemies/phantom_move.png',
               frameWidth: 64, frameHeight: 64, frames: 8, frameRate: 14 },
      death: { path: 'assets/sprites/enemies/phantom_death.png',
               frameWidth: 64, frameHeight: 64, frames: 6, frameRate: 14 },
    },
  },
  // Veth Titan — boss, def.radius 22. 128px cell for the same reason as the
  // colossus. The art is a four-legged beast, about 93 x 104 display px drawn;
  // scale 0.99 holds its longest side at 104.
  {
    category: 'enemy', type: 'titan',
    scale: 0.99, anchor: { x: 0.5, y: 0.5 }, baseFacing: 'right',
    ground: { footY: 57.4, width: 95.5 },
    states: {
      move:  { path: 'assets/sprites/enemies/titan_move.png',
               frameWidth: 128, frameHeight: 128, frames: 8, frameRate: 8 },
      death: { path: 'assets/sprites/enemies/titan_death.png',
               frameWidth: 128, frameHeight: 128, frames: 6, frameRate: 10 },
    },
  },

  // --- Towers ---------------------------------------------------------
  // Static emplacements: idle is a single frame, loaded as a plain texture
  // rather than an animation (frames: 1 is only broken for a one-shot state,
  // which never fires animationcomplete — idle just sits there, which is
  // correct). Attack is the firing beat.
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
  // Mage keeps the 96px cell from its old, narrow art. The 4.2 art is the
  // widest tower, so it scales down hardest to hold the 36px tower footprint.
  {
    category: 'tower', type: 'mage',
    scale: 0.54, anchor: { x: 0.5, y: 0.5 }, baseFacing: 'right',
    ground: { footY: 22.7, width: 37.3 },
    states: {
      idle:   { path: 'assets/sprites/towers/mage_idle.png',
                frameWidth: 96, frameHeight: 96, frames: 1 },
      attack: { path: 'assets/sprites/towers/mage_attack.png',
                frameWidth: 96, frameHeight: 96, frames: 5, frameRate: 14 },
    },
  },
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
    category: 'tower', type: 'ice',
    scale: 0.78, anchor: { x: 0.5, y: 0.5 }, baseFacing: 'right',
    ground: { footY: 21.8, width: 35.9 },
    states: {
      idle:   { path: 'assets/sprites/towers/ice_idle.png',
                frameWidth: 64, frameHeight: 64, frames: 1 },
      attack: { path: 'assets/sprites/towers/ice_attack.png',
                frameWidth: 64, frameHeight: 64, frames: 5, frameRate: 14 },
    },
  },
  {
    category: 'tower', type: 'sniper',
    scale: 0.75, anchor: { x: 0.5, y: 0.5 }, baseFacing: 'right',
    ground: { footY: 21.0, width: 36.0 },
    states: {
      idle:   { path: 'assets/sprites/towers/sniper_idle.png',
                frameWidth: 64, frameHeight: 64, frames: 1 },
      attack: { path: 'assets/sprites/towers/sniper_attack.png',
                frameWidth: 64, frameHeight: 64, frames: 5, frameRate: 14 },
    },
  },
  // Barracks never fires — its soldiers do the fighting — so it has no
  // attack state at all.
  {
    category: 'tower', type: 'barracks',
    scale: 0.75, anchor: { x: 0.5, y: 0.5 }, baseFacing: 'right',
    ground: { footY: 21.0, width: 36.0 },
    states: {
      idle: { path: 'assets/sprites/towers/barracks_idle.png',
              frameWidth: 64, frameHeight: 64, frames: 1 },
    },
  },

  // --- Heroes ----------------------------------------------------------
  // Heroes walk the path, so unlike towers and units they get a real gait:
  // idle, move and attack all animate.
  {
    category: 'hero', type: 'rael',
    scale: 0.76, anchor: { x: 0.5, y: 0.5 }, baseFacing: 'right',
    ground: { footY: 21.3, width: 27.4 },
    states: {
      idle:   { path: 'assets/sprites/heroes/rael_idle.png',
                frameWidth: 64, frameHeight: 64, frames: 6, frameRate: 8 },
      move:   { path: 'assets/sprites/heroes/rael_move.png',
                frameWidth: 64, frameHeight: 64, frames: 8, frameRate: 12 },
      attack: { path: 'assets/sprites/heroes/rael_attack.png',
                frameWidth: 64, frameHeight: 64, frames: 5, frameRate: 14 },
    },
  },
  {
    category: 'hero', type: 'engineer',
    scale: 0.75, anchor: { x: 0.5, y: 0.5 }, baseFacing: 'right',
    ground: { footY: 21.0, width: 30.0 },
    states: {
      idle:   { path: 'assets/sprites/heroes/engineer_idle.png',
                frameWidth: 64, frameHeight: 64, frames: 6, frameRate: 8 },
      move:   { path: 'assets/sprites/heroes/engineer_move.png',
                frameWidth: 64, frameHeight: 64, frames: 8, frameRate: 12 },
      attack: { path: 'assets/sprites/heroes/engineer_attack.png',
                frameWidth: 64, frameHeight: 64, frames: 5, frameRate: 14 },
    },
  },
  {
    category: 'hero', type: 'scout',
    scale: 0.76, anchor: { x: 0.5, y: 0.5 }, baseFacing: 'right',
    ground: { footY: 21.3, width: 28.9 },
    states: {
      idle:   { path: 'assets/sprites/heroes/scout_idle.png',
                frameWidth: 64, frameHeight: 64, frames: 6, frameRate: 8 },
      move:   { path: 'assets/sprites/heroes/scout_move.png',
                frameWidth: 64, frameHeight: 64, frames: 8, frameRate: 12 },
      attack: { path: 'assets/sprites/heroes/scout_attack.png',
                frameWidth: 64, frameHeight: 64, frames: 5, frameRate: 14 },
    },
  },
  {
    category: 'hero', type: 'pyro',
    scale: 0.78, anchor: { x: 0.5, y: 0.5 }, baseFacing: 'right',
    ground: { footY: 21.8, width: 31.2 },
    states: {
      idle:   { path: 'assets/sprites/heroes/pyro_idle.png',
                frameWidth: 64, frameHeight: 64, frames: 6, frameRate: 8 },
      move:   { path: 'assets/sprites/heroes/pyro_move.png',
                frameWidth: 64, frameHeight: 64, frames: 8, frameRate: 12 },
      attack: { path: 'assets/sprites/heroes/pyro_attack.png',
                frameWidth: 64, frameHeight: 64, frames: 5, frameRate: 14 },
    },
  },

  // --- Units -------------------------------------------------------------
  // The soldier walks to its rally point: a `move` state is wired in
  // Soldier.update and falls back to idle until a sheet is registered here.
  // The sentry is bolted down — just idle and attack, like the towers.
  {
    category: 'soldier', type: 'default',
    scale: 0.54, anchor: { x: 0.5, y: 0.5 }, baseFacing: 'right',
    ground: { footY: 12.4, width: 16.2 },
    states: {
      idle:   { path: 'assets/sprites/soldiers/default_idle.png',
                frameWidth: 48, frameHeight: 48, frames: 6, frameRate: 8 },
      attack: { path: 'assets/sprites/soldiers/default_attack.png',
                frameWidth: 48, frameHeight: 48, frames: 5, frameRate: 16 },
    },
  },
  {
    category: 'sentry', type: 'default',
    scale: 0.58, anchor: { x: 0.5, y: 0.5 }, baseFacing: 'right',
    ground: { footY: 12.8, width: 15.1 },
    states: {
      idle:   { path: 'assets/sprites/sentry/default_idle.png',
                frameWidth: 48, frameHeight: 48, frames: 6, frameRate: 8 },
      attack: { path: 'assets/sprites/sentry/default_attack.png',
                frameWidth: 48, frameHeight: 48, frames: 5, frameRate: 16 },
    },
  },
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
export const SPRITE_MANIFEST = withPilotSprites(mergeVariants(BASE_SPRITE_MANIFEST, SPRITE_VARIANTS));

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
