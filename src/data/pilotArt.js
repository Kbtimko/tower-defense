// Art pilot: Blender-rendered brute, cannon (T1-T3) and map 0, shown in place of
// the current art when the page is opened with `?art=new` (any build), so the
// two can be compared. Off by default. No Phaser import: Node tools read MAPS,
// and turn the pilot on with ART=new in the environment.
import { SPRITE_VARIANTS } from './spriteVariants.js';

export function pilotArtOn(search = globalThis.location?.search ?? '', env = globalThis.process?.env ?? {}) {
  return new URLSearchParams(search).get('art') === 'new' || env.ART === 'new';
}

const sheet = (name, frames, frameRate, rows) => ({
  path: `assets/sprites/pilot/${name}.png`, frameWidth: 96, frameHeight: 96, frames, frameRate, rows,
});

const cannonTier = (t, ground, muzzle) => ({
  scale: 1, anchor: { x: 0.5, y: 0.6354 }, ground, muzzle,
  directions: 16,
  ownTierSize: true, // each tier is modelled at its own size
  states: {
    idle: sheet(`cannon_t${t}_idle`, 1, 1, 16),
    attack: sheet(`cannon_t${t}_attack`, 4, 14, 16),
  },
});

// The pilot stops at tier 3; tier 4 keeps today's art, which does not turn.
const oldCannon = (v) => ({
  scale: 0.65, anchor: { x: 0.5, y: 0.5 }, directions: null, ownTierSize: false, muzzle: null,
  ...SPRITE_VARIANTS['tower/cannon']?.[v],
});

export const PILOT_SPRITES = [
  {
    category: 'enemy', type: 'brute', baseFacing: 'right',
    scale: 1, anchor: { x: 0.5, y: 0.5625 }, directions: 3,
    ground: { footY: 24, width: 44 },
    body: { width: 46, height: 70 }, // what the HP bar clears; the cell is mostly air
    states: {
      // 12 fps plants the knuckles: one cycle covers ~32 px at the brute's 38 px/s.
      move: sheet('brute_move', 10, 12, 3),
      attack: sheet('brute_attack', 9, 11, 3),
      death: sheet('brute_death', 9, 12, 3),
    },
  },
  {
    category: 'tower', type: 'cannon', baseFacing: 'right',
    ...cannonTier(1, { footY: 19, width: 51 }, { reach: 25, lift: 17 }),
    variants: {
      t2: cannonTier(2, { footY: 21, width: 54 }, { reach: 35, lift: 19 }),
      t3: cannonTier(3, { footY: 23, width: 59 }, { reach: 36, lift: 20 }),
      t4a: oldCannon('t4a'),
      t4b: oldCannon('t4b'),
    },
  },
];

export function withPilotSprites(manifest, on = pilotArtOn()) {
  if (!on) return manifest;
  return manifest.map(e => PILOT_SPRITES.find(p => p.category === e.category && p.type === e.type) ?? e);
}

const norm = pts => pts.map(([x, y]) => [+(x / 1280).toFixed(4), +(y / 720).toFixed(4)]);

// Map 0 redrawn: broad bends that use the whole board, pads in clear ground on the
// inside of the bends. Road and pads are painted into the backdrop by
// scripts/blender/terrain.py from this same data.
const PILOT_MAPS = {
  0: {
    waypoints: norm([[0,205], [150,200], [300,185], [400,250], [395,375], [290,455], [270,560], [380,625], [540,610], [640,520], [640,390], [650,250], [760,165], [910,175], [985,280], [950,400], [985,520], [1110,560], [1280,545]]),
    towerSlots: norm([[322,262], [196,266], [330,545], [468,566], [578,452], [722,268], [898,246], [704,440], [1024,448], [1128,496]]),
    backgroundImage: 'map_0_outpost_sigma_pilot.png',
    roadRenderer: 'painted',
    // Pads stand further off the wider road, so coverage per pad drops; this brings the
    // simulator back to the shipped layout's 72% of lives kept.
    rewardMult: 0.42,
  },
};

export function withPilotMap(map, on = pilotArtOn()) {
  return on && PILOT_MAPS[map.id] ? { ...map, ...PILOT_MAPS[map.id] } : map;
}
