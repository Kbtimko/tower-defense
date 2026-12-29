// Hero, soldier and sentry art: Blender-rendered by scripts/blender/people.py + pack_atlas.py.
// Each is one trimmed atlas whose frames are named `<tier>_<state>_<row>_<frame>`. People have
// three rows (side, down, up; left is the side mirrored); the sentry turns through 16 headings.
const DIR = 'assets/sprites/units';
const CELL = 160;
const FOOT_PX = 20; // the ground line's distance below the cell centre, from people.py

function state(tier, name, frames, frameRate) {
  return { atlasPrefix: `${tier}_${name}`, frameWidth: CELL, frameHeight: CELL, frames, frameRate };
}

// `hit` is the attack frame the weapon lands on (or the bow looses on), counted from 0.
// `stride` is the walk's frame rate: fast enough that the planted foot does not slide.
const person = (tier, stride) => ({
  idle: state(tier, 'idle', 4, 5),
  move: state(tier, 'move', 8, stride),
  attack: { ...state(tier, 'attack', 5, 14), hit: 1 },
  death: state(tier, 'death', 6, 10),
});

const unit = (category, type, file, footY, rest) => ({
  category, type, baseFacing: 'right', scale: 1,
  anchor: { x: 0.5, y: 0.5 + (FOOT_PX - footY) / CELL },
  atlas: { key: `atlas-unit-${file}`, path: `${DIR}/${file}.png` },
  ...rest,
});

const hero = id => unit('hero', id, id, 20, {
  ground: { footY: 20, width: 30 },
  body: { width: 44, height: 46 },
  directions: 3,
  states: person('t1', 18),
});

export const UNIT_ART = [
  hero('rael'), hero('engineer'), hero('scout'), hero('pyro'),
  unit('soldier', 'default', 'soldier', 13, {
    ground: { footY: 13, width: 20 },
    body: { width: 30, height: 46 },
    directions: 3,
    ownTierSize: true, // each tier is modelled at its own size
    states: person('t1', 16),
    variants: Object.fromEntries(['t2', 't3', 't4a', 't4b'].map(t => [t, { states: person(t, 16) }])),
  }),
  unit('sentry', 'default', 'sentry', 10, {
    ground: { footY: 10, width: 24 },
    body: { width: 28, height: 36 },
    directions: 16,
    // Barrel tip from the entity: people.py prints it from the ground, 10 px lower.
    muzzle: { reach: 16, lift: 0 },
    states: { idle: state('t1', 'idle', 1, 1), attack: state('t1', 'attack', 2, 14) },
  }),
];
