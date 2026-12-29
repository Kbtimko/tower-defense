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

// The final boss, by overmind.py: a bigger cell, and one look per phase in bossPhases.js.
// t1 is armoured, t2 bare, t3 the bare art enraged: redder, with legs that keep up.
const BOSS_CELL = 256;
const BOSS_FOOT_PX = 48;
const BOSS_FOOT_Y = 30;
const BOSS_STRIDE = 14.7;
const bossPhases = ENEMY_DEFS.overmind.boss.phases;
const pose = (prefix, frames, frameRate, extra) =>
  ({ atlasPrefix: prefix, frameWidth: BOSS_CELL, frameHeight: BOSS_CELL, frames, frameRate, ...extra });
const bossLook = (tier, phase) => ({
  move: pose(`${tier}_move`, 8, 8 * ENEMY_DEFS.overmind.speed * (phase.speedMult ?? 1) / BOSS_STRIDE),
  attack: pose(`${tier}_attack`, 5, 7, { hit: 2 }),
});
// Played once, to the camera, whichever way she was walking. One that is over before she can
// move again holds its last frame until then.
const show = (prefix, frames, frameRate, hold = 0) =>
  pose(prefix, frames, frameRate, { directions: 1, linger: Math.max(0, 1000 * (hold - frames / frameRate)) });

const overmind = {
  category: 'enemy', type: 'overmind', baseFacing: 'right', scale: 1, directions: 3,
  anchor: { x: 0.5, y: 0.5 + (BOSS_FOOT_PX - BOSS_FOOT_Y) / BOSS_CELL },
  atlas: { key: 'atlas-enemy-overmind', path: `${DIR}/overmind.png` },
  ground: { footY: BOSS_FOOT_Y, width: 104 }, body: { width: 120, height: 210 },
  states: {
    ...bossLook('t1', bossPhases[0]),
    hatch: show('t1_hatch', 7, 7, bossPhases[0].hatch.hold),
    shatter: show('t1_shatter', 8, 9, bossPhases[1].hold),
    death: show('t2_death', 9, 5),
  },
  variants: {
    t2: { states: bossLook('t2', bossPhases[1]) },
    t3: { states: bossLook('t2', bossPhases[2]), tint: 0xff8a78 },
  },
};

export const ENEMY_ART = [
  enemy('drone',    { footY: 12, width: 34, body: { width: 36, height: 38 }, stride: 16 }),
  enemy('skitter',  { footY: 10, width: 28, body: { width: 30, height: 40 }, stride: 20, attack: 16 }),
  enemy('mender',   { footY: 12, width: 34, body: { width: 38, height: 68 }, stride: 17 }),
  enemy('colossus', { footY: 16, width: 54, body: { width: 58, height: 76 }, stride: 17, attack: 10 }),
  // A flyer, so its stride is one wingbeat: its shadow falls well below it. Nothing on the ground can block it, so it never attacks.
  enemy('phantom',  { footY: 12, width: 32, body: { width: 40, height: 44 }, stride: 80, attack: 0 }),
  // Falls slowly, so the body is still there for the last blast of DEATH_FX.boss.
  enemy('titan',    { footY: 24, width: 74, body: { width: 80, height: 74 }, stride: 25.6, walk: 12, attack: 9, fall: 8 }),
  overmind,
];
