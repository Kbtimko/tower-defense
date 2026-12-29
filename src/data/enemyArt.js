import { ENEMY_DEFS } from './enemies.js';

// Enemy art, all but the brute: Blender-rendered by scripts/blender/hive.py + pack_atlas.py.
// Each is one trimmed atlas whose frames are named `t1_<state>_<row>_<frame>`; rows are the
// side, down and up views, and left is the side view mirrored.
const DIR = 'assets/sprites/enemies';
const CELL = 192;
const FOOT_PX = 24; // the ground point's distance below the cell centre, from hive.py

const state = (name, frames, frameRate) =>
  ({ atlasPrefix: `t1_${name}`, frameWidth: CELL, frameHeight: CELL, frames, frameRate });

// `stride` is the ground one walk cycle covers, in px, from hive.py's leg reach. The frame rate
// follows from the type's speed, so planted feet do not slide.
// `hit` is the attack frame the bite or blow lands on, counted from 0; `fall` is the death's
// frame rate.
// `body` is what the HP bar clears; the cell is mostly air.
const enemy = (type, { footY, width, body, stride, walk = 8, attack = 12, fall = 12 }) => ({
  category: 'enemy', type, baseFacing: 'right', scale: 1, directions: 3,
  anchor: { x: 0.5, y: 0.5 + (FOOT_PX - footY) / CELL },
  atlas: { key: `atlas-enemy-${type}`, path: `${DIR}/${type}.png` },
  ground: { footY, width }, body,
  states: {
    move: state('move', walk, walk * ENEMY_DEFS[type].speed / stride),
    ...(attack && { attack: { ...state('attack', 7, attack), hit: 3 } }),
    death: state('death', 8, fall),
  },
});

export const ENEMY_ART = [
  enemy('drone',    { footY: 12, width: 34, body: { width: 36, height: 38 }, stride: 16 }),
  enemy('skitter',  { footY: 10, width: 28, body: { width: 30, height: 40 }, stride: 20, attack: 16 }),
  enemy('mender',   { footY: 12, width: 34, body: { width: 38, height: 68 }, stride: 17 }),
  enemy('colossus', { footY: 16, width: 54, body: { width: 58, height: 76 }, stride: 17, attack: 10 }),
  // A flyer, so its stride is one wingbeat: its shadow falls well below it. Nothing on the ground can block it, so it never attacks.
  enemy('phantom',  { footY: 12, width: 32, body: { width: 40, height: 44 }, stride: 80, attack: 0 }),
  // Falls slowly, so the body is still there for the last blast of DEATH_FX.boss.
  enemy('titan',    { footY: 24, width: 74, body: { width: 80, height: 74 }, stride: 25.6, walk: 12, attack: 9, fall: 8 }),
];
