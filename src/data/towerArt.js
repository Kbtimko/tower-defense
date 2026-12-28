// Tower art: 30 Blender-rendered weapons (six types x T1-T3, T4A, T4B) that all stand on
// one shared platform image. Built by scripts/blender/towers.py + pack_towers.py; each type
// is one trimmed atlas whose frames are named `<tier>_<state>_<heading>_<frame>`.
const DIR = 'assets/sprites/towers';
const CELL = 128;
const HEADINGS = 16;

// Same object for every weapon, so no tier can drift onto a platform of its own.
export const TOWER_PLATFORM = { key: 'tower-platform', path: `${DIR}/platform.png` };

// Barrel tips in px from the pad centre, printed by towers.py.
const MUZZLES = {
  archer: { t1: [30, 23], t2: [32, 24], t3: [34, 25], t4a: [32, 25], t4b: [41, 27] },
  cannon: { t1: [26, 19], t2: [35, 20], t3: [35, 20], t4a: [22, 25], t4b: [34, 19] },
  sniper: { t1: [36, 21], t2: [46, 21], t3: [50, 22], t4a: [52, 23], t4b: [35, 21] },
  // Static casters fire from the orb or crystal: no reach, only height.
  mage: { t1: [0, 40], t2: [0, 45], t3: [0, 52], t4a: [0, 56], t4b: [0, 62] },
  ice: { t1: [0, 32], t2: [0, 37], t3: [0, 42], t4a: [0, 42], t4b: [0, 44] },
  barracks: {},
};

const AIMING = {
  directions: HEADINGS,
  states: t => ({
    idle: state(t, 'idle', 1, 1),
    attack: state(t, 'attack', 2, 12),
  }),
};
const CASTER = {
  directions: null,
  states: t => ({ idle: state(t, 'idle', 6, 7), attack: state(t, 'attack', 3, 12) }),
};
const BUILDING = { directions: null, states: t => ({ idle: state(t, 'idle', 6, 7) }) };

function state(tier, name, frames, frameRate) {
  return { atlasPrefix: `${tier}_${name}`, frameWidth: CELL, frameHeight: CELL, frames, frameRate };
}

function look(kind, type, tier) {
  const m = MUZZLES[type][tier];
  return { muzzle: m ? { reach: m[0], lift: m[1] } : null, states: kind.states(tier) };
}

const tower = (type, kind) => ({
  category: 'tower', type, baseFacing: 'right',
  scale: 1, anchor: { x: 0.5, y: 0.65625 },
  ground: { footY: 18, width: 51 },
  body: { width: 52, height: 72 },
  directions: kind.directions,
  ownTierSize: true, // each tier is modelled at its own size
  atlas: { key: `atlas-tower-${type}`, path: `${DIR}/${type}.png` },
  platform: TOWER_PLATFORM,
  ...look(kind, type, 't1'),
  variants: Object.fromEntries(['t2', 't3', 't4a', 't4b'].map(t => [t, look(kind, type, t)])),
});

export const TOWER_ART = [
  tower('archer', AIMING), tower('mage', CASTER), tower('cannon', AIMING),
  tower('ice', CASTER), tower('sniper', AIMING), tower('barracks', BUILDING),
];
