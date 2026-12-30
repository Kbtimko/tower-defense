// Damage per second an enemy deals to the soldier blocking it. A balance dial,
// not a per-enemy stat: every enemy melees at this rate, so it sets how long any
// squad can hold a lane (count x hp / this) and is what the barracks table is
// tuned against. See src/data/barracksBalance.test.js for the rules it feeds.
export const ENEMY_MELEE_DAMAGE = 12;

export const ENEMY_DEFS = {
  drone:    { type: 'drone',    name: 'Veth Drone',    icon: '🤖', hp: 70,  speed: 50,  reward: 14, armor: 0,  color: 0x33ff66, radius: 9,  flying: false },
  skitter:  { type: 'skitter',  name: 'Veth Skitter',  icon: '🪲', hp: 40,  speed: 90,  reward: 15, armor: 0,  color: 0xff6600, radius: 7,  flying: false },
  brute:    { type: 'brute',    name: 'Veth Brute',    icon: '🦏', hp: 120, speed: 38,  reward: 22, armor: 8,  color: 0x9a7b4f, radius: 11, flying: false },
  colossus: { type: 'colossus', name: 'Veth Colossus', icon: '🦖', hp: 400, speed: 28,  reward: 55, armor: 15, color: 0x880044, radius: 16, flying: false },
  phantom:  { type: 'phantom',  name: 'Veth Phantom',  icon: '👻', hp: 60,  speed: 140, reward: 12, armor: 0,  color: 0x9b59b6, radius: 9,  flying: true  },
  titan:    { type: 'titan',    name: 'Veth Titan',    icon: '👹', hp: 800, speed: 28,  reward: 80, armor: 20, color: 0xe74c3c, radius: 22, flying: false },
  // HP and reward match the brute on purpose: waves swap them one for one.
  mender:   { type: 'mender',   name: 'Veth Mender',   icon: '💚', hp: 120, speed: 45,  reward: 22, armor: 0,  color: 0x6effaa, radius: 10, flying: false,
              heal: { radius: 90, interval: 2.5, fraction: 0.15 } },
  // The final boss, on Last Light's last wave only. Phases run in order as her health falls
  // past `below`; src/systems/bossPhases.js plays them in the game and the simulator.
  // `leakCost` is lives lost at the gate: all of them. `heldFrom` is the path point she must
  // reach (about 150 px in) before soldiers or the hero can hold her.
  overmind: { type: 'overmind', name: 'Veth Overmind', icon: '👑', hp: 2700, speed: 18, reward: 300, armor: 20, color: 0xb06cff, radius: 32, flying: false,
              leakCost: Infinity, heldFrom: 10,
              boss: { phases: [
                { hatch: { every: 9, hold: 1, spawn: ['drone', 'skitter', 'drone'], gap: 16 } },
                { below: 0.65, armor: 0, hurtMult: 1.25, hold: 2.5 },
                { below: 0.30, armor: 0, hurtMult: 1.25, speedMult: 1.8 },
              ] } },
};
