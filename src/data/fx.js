// FX tunables: projectile shapes/colours/sizes and the trail, muzzle and impact
// particle effects they reference. Texture keys come from systems/fxTextures.js.
// Colours are the art-bible tower accents; sentry matches SentryTurret's COLOR.

export const SOLDIER_MUZZLE = 'soldier';

// Effect fields: texture, tint, lifespan (ms), quantity, speed {min,max},
// scale {start,end}, alpha {start,end}, blendMode ('ADD' | 'NORMAL').
// Trails add `rate` (particles/second). Impacts may be an array of layers.
export const TRAIL_FX = {
  none: { rate: 0 },
  streak: {
    texture: 'fx-glow', tint: 0xffb000, lifespan: 180, quantity: 1, rate: 40,
    speed: { min: 0, max: 8 }, scale: { start: 0.25, end: 0 },
    alpha: { start: 0.7, end: 0 }, blendMode: 'ADD',
  },
  smoke: {
    texture: 'fx-smoke', tint: 0xb0aaa0, lifespan: 420, quantity: 1, rate: 30,
    speed: { min: 4, max: 14 }, scale: { start: 0.2, end: 0.5 },
    alpha: { start: 0.5, end: 0 }, blendMode: 'NORMAL',
  },
  sparkle: {
    texture: 'fx-spark', tint: 0xdd00ff, lifespan: 300, quantity: 1, rate: 50,
    speed: { min: 6, max: 22 }, scale: { start: 0.3, end: 0 },
    alpha: { start: 0.9, end: 0 }, blendMode: 'ADD',
  },
  frost: {
    texture: 'fx-shard', tint: 0x7fe9ff, lifespan: 320, quantity: 1, rate: 35,
    speed: { min: 2, max: 12 }, scale: { start: 0.25, end: 0 },
    alpha: { start: 0.8, end: 0 }, blendMode: 'ADD',
  },
};

export const MUZZLE_FX = {
  small: {
    texture: 'fx-glow', tint: 0xffe9a0, lifespan: 140, quantity: 3,
    speed: { min: 20, max: 50 }, scale: { start: 0.3, end: 0 },
    alpha: { start: 0.9, end: 0 }, blendMode: 'ADD',
  },
  big: {
    texture: 'fx-ember', tint: 0xff7a2f, lifespan: 260, quantity: 8,
    speed: { min: 30, max: 90 }, scale: { start: 0.45, end: 0 },
    alpha: { start: 1, end: 0 }, blendMode: 'ADD',
  },
  soldier: {
    texture: 'fx-spark', tint: 0xffd34d, lifespan: 100, quantity: 2,
    speed: { min: 15, max: 35 }, scale: { start: 0.2, end: 0 },
    alpha: { start: 0.8, end: 0 }, blendMode: 'ADD',
  },
  // Melee blows, shown where they land.
  slash: {
    texture: 'fx-spark', tint: 0x8fefff, lifespan: 180, quantity: 5,
    speed: { min: 40, max: 110 }, scale: { start: 0.4, end: 0 },
    alpha: { start: 1, end: 0 }, blendMode: 'ADD',
  },
  clang: {
    texture: 'fx-spark', tint: 0xffe9a0, lifespan: 180, quantity: 5,
    speed: { min: 40, max: 100 }, scale: { start: 0.4, end: 0 },
    alpha: { start: 1, end: 0 }, blendMode: 'ADD',
  },
  flame: {
    texture: 'fx-ember', tint: 0xff8a1f, lifespan: 280, quantity: 7,
    speed: { min: 20, max: 80 }, scale: { start: 0.5, end: 0 },
    alpha: { start: 1, end: 0 }, blendMode: 'ADD',
  },
  bite: {
    texture: 'fx-spark', tint: 0xff5a4a, lifespan: 180, quantity: 4,
    speed: { min: 30, max: 80 }, scale: { start: 0.35, end: 0 },
    alpha: { start: 1, end: 0 }, blendMode: 'NORMAL',
  },
  slam: {
    texture: 'fx-smoke', tint: 0xb0a48f, lifespan: 380, quantity: 7,
    speed: { min: 25, max: 75 }, scale: { start: 0.25, end: 0.6 },
    alpha: { start: 0.65, end: 0 }, blendMode: 'NORMAL',
  },
};

// Hero blows: the MUZZLE_FX key shown at the hit, and for a bow the colour of the
// arrow's streak (`life` in seconds, `reach` px from the hero to the bow). The hit is instant, so the streak is only a picture.
export const HERO_STRIKE_FX = {
  rael:     { fx: 'slash' },
  engineer: { fx: 'clang' },
  scout:    { fx: 'clang', streak: { color: 0xd8ff9a, life: 0.12, reach: 16 } },
  pyro:     { fx: 'flame' },
};

// What an enemy's blow throws up, by DEATH_CLASS size: teeth or fists.
export const ENEMY_STRIKE_FX = { small: 'bite', large: 'slam', boss: 'slam' };

export const IMPACT_FX = {
  spark: {
    texture: 'fx-spark', tint: 0xffe9a0, lifespan: 220, quantity: 6,
    speed: { min: 40, max: 110 }, scale: { start: 0.4, end: 0 },
    alpha: { start: 1, end: 0 }, blendMode: 'ADD',
  },
  // Two layers so the cannon blast reads big: dark smoke body plus hot embers.
  explosion: [
    {
      texture: 'fx-smoke', tint: 0x6b6258, lifespan: 600, quantity: 10,
      speed: { min: 20, max: 80 }, scale: { start: 0.4, end: 1.1 },
      alpha: { start: 0.7, end: 0 }, blendMode: 'NORMAL',
    },
    {
      texture: 'fx-ember', tint: 0xff7a2f, lifespan: 450, quantity: 16,
      speed: { min: 60, max: 180 }, scale: { start: 0.5, end: 0 },
      alpha: { start: 1, end: 0 }, blendMode: 'ADD',
    },
  ],
  burst: {
    texture: 'fx-glow', tint: 0xdd00ff, lifespan: 320, quantity: 10,
    speed: { min: 30, max: 100 }, scale: { start: 0.5, end: 0 },
    alpha: { start: 1, end: 0 }, blendMode: 'ADD',
  },
  frost: {
    texture: 'fx-shard', tint: 0x7fe9ff, lifespan: 380, quantity: 8,
    speed: { min: 30, max: 90 }, scale: { start: 0.5, end: 0 },
    alpha: { start: 1, end: 0 }, blendMode: 'ADD',
  },
  pierce: {
    texture: 'fx-spark', tint: 0xff3355, lifespan: 260, quantity: 7,
    speed: { min: 60, max: 150 }, scale: { start: 0.45, end: 0 },
    alpha: { start: 1, end: 0 }, blendMode: 'ADD',
  },
  // Hit/death effects (roadmap 1.6).
  // Neutral white: the enemy colour tint is applied at spawn time, not baked here.
  // NORMAL blend, not ADD: all particles start at one point, and stacked additive
  // layers clamp any tint to a white disc over the dying sprite.
  pop: {
    texture: 'fx-glow', tint: 0xffffff, lifespan: 260, quantity: 8,
    speed: { min: 30, max: 90 }, scale: { start: 0.45, end: 0 },
    alpha: { start: 1, end: 0 }, blendMode: 'NORMAL',
  },
  // Large/boss death burst. Own key so it neither wears the mage impact's purple
  // nor shares its emitter. NORMAL blend for the same reason as pop above.
  deathBurst: {
    texture: 'fx-glow', tint: 0xffffff, lifespan: 380, quantity: 14,
    speed: { min: 40, max: 130 }, scale: { start: 0.7, end: 0 },
    alpha: { start: 1, end: 0 }, blendMode: 'NORMAL',
  },
  // gravityY (px/s^2) is a Phaser emitter key; the spawner must forward it.
  debris: {
    texture: 'fx-shard', tint: 0x2a2430, lifespan: 600, quantity: 8,
    speed: { min: 50, max: 140 }, scale: { start: 0.5, end: 0.2 },
    alpha: { start: 1, end: 0 }, blendMode: 'NORMAL', gravityY: 260,
  },
  // Build/sell ring and its gold upgrade twin. Two single-colour entries rather
  // than tinting one shared emitter: tints are fixed per emitter (see TINT_AT_SPAWN).
  ringBurst: {
    texture: 'fx-ring', tint: 0xbfefff, lifespan: 380, quantity: 1,
    speed: { min: 0, max: 0 }, scale: { start: 0.3, end: 1.6 },
    alpha: { start: 0.85, end: 0 }, blendMode: 'ADD',
  },
  ringBurstGold: {
    texture: 'fx-ring', tint: 0xffd700, lifespan: 420, quantity: 1,
    speed: { min: 0, max: 0 }, scale: { start: 0.3, end: 1.8 },
    alpha: { start: 0.9, end: 0 }, blendMode: 'ADD',
  },
  // Sell smoke: grey, NORMAL blend, drifts out from the sold tower.
  sellPuff: {
    texture: 'fx-smoke', tint: 0x8a8580, lifespan: 450, quantity: 6,
    speed: { min: 20, max: 60 }, scale: { start: 0.4, end: 0.9 },
    alpha: { start: 0.7, end: 0 }, blendMode: 'NORMAL',
  },
  shockwave: {
    texture: 'fx-ring', tint: 0xffffff, lifespan: 500, quantity: 1,
    speed: { min: 0, max: 0 }, scale: { start: 0.2, end: 2.4 },
    alpha: { start: 0.8, end: 0 }, blendMode: 'ADD',
  },
};

export const PROJECTILE_FX = {
  archer: {
    shape: 'arrow', color: 0xffb000, size: { length: 12, width: 2 },
    trail: 'streak', muzzle: 'small', impact: 'spark',
  },
  mage: {
    shape: 'bolt', color: 0xdd00ff, size: 4,
    trail: 'sparkle', muzzle: 'small', impact: 'burst',
    branches: { A: { color: 0xf080ff } }, // Archmage: brighter
  },
  cannon: {
    shape: 'shell', color: 0xff7a2f, size: 4, arc: 36, shadow: true,
    trail: 'smoke', muzzle: 'big', impact: 'explosion',
    branches: { A: { size: 5, arc: 48 } }, // Artillery: heavier, higher lob
  },
  ice: {
    shape: 'shard', color: 0x00eeff, size: { length: 10 },
    trail: 'frost', muzzle: 'small', impact: 'frost',
  },
  sniper: {
    shape: 'tracer', color: 0xff3355, size: { length: 26, width: 2 },
    trail: 'none', muzzle: 'small', impact: 'pierce',
  },
  barracks: {
    shape: 'bolt', color: 0xffd34d, size: 4,
    trail: 'none', muzzle: 'soldier', impact: 'spark',
  },
  sentry: {
    shape: 'bolt', color: 0xff9933, size: 4,
    trail: 'none', muzzle: 'small', impact: 'spark',
  },
};

export const PROJECTILE_SHAPES = ['arrow', 'shell', 'bolt', 'shard', 'tracer'];

// Drawing proportions for projectile bodies (see entities/Projectile.js).
export const PROJECTILE_DRAW = {
  rimColor: 0x2a1a10,        // shell outline
  coreColor: 0xffffff,       // bolt hot centre
  coreRatio: 0.5,            // bolt core radius / body radius
  glowRadiusRatio: 3,        // bolt glow radius / body radius
  arrowHead: 4,              // arrow head length
  arrowHeadSpread: 1.5,      // arrow head half-width / shaft width
  rimWidth: 1,               // shell outline stroke width
  shardWidthRatio: 0.3,      // shard half-width / length
  shadow: { width: 14, height: 6, color: 0x000000, alpha: 0.5, minScale: 0.75 },
};

// On hit the sprite widens and flattens (scaleX 1+a, scaleY 1-a), easing back to 1.
export const HIT_SQUASH = { duration: 0.12, amount: 0.18 }; // seconds

// Archmage chain-lightning bolt: how long each link stays on screen. Seconds.
export const CHAIN_BOLT = { duration: 0.15 };

// Hit-stop: a brief whole-scene freeze on heavy hits (>= heavyFraction of maxHp,
// or any kill of a large/boss enemy), rate-limited by cooldown. Seconds.
export const HIT_STOP = { duration: 0.05, cooldown: 0.6, heavyFraction: 0.25 };

export const DEATH_CLASS = {
  drone: 'small', skitter: 'small', phantom: 'small', mender: 'small',
  brute: 'large', colossus: 'large',
  titan: 'boss', overmind: 'boss',
};

// Per class, or per type for one with its own: effect (IMPACT_FX key) fired `delay` ms after
// death at an optional `dx`,`dy` from the body, timed to the death
// frames: a large body hits the ground 400 ms in, the boss fades from 750 ms.
export const DEATH_FX = {
  small: [{ effect: 'pop', delay: 0 }],
  large: [{ effect: 'deathBurst', delay: 0 }, { effect: 'debris', delay: 400 }],
  boss: [
    { effect: 'deathBurst', delay: 0 },
    { effect: 'deathBurst', delay: 250 },
    { effect: 'deathBurst', delay: 500 },
    { effect: 'deathBurst', delay: 750 },
    { effect: 'explosion', delay: 900 },
    { effect: 'debris', delay: 900 },
    { effect: 'shockwave', delay: 900 },
  ],
  // Her core swells and bursts, she topples at 1000 ms, and the last blast goes off over the body.
  overmind: [
    { effect: 'shockwave', delay: 0, dy: -30 },
    { effect: 'deathBurst', delay: 200, dx: -34, dy: -50 },
    { effect: 'deathBurst', delay: 400, dx: 36, dy: -20 },
    { effect: 'deathBurst', delay: 600, dx: 0, dy: -70 },
    { effect: 'explosion', delay: 850, dy: -30 },
    { effect: 'shockwave', delay: 850, dy: -30 },
    { effect: 'debris', delay: 1000, dy: 10 },
    { effect: 'explosion', delay: 1450, dy: 10 },
    { effect: 'shockwave', delay: 1450, dy: 10 },
  ],
};

// The final boss's own moments: her shell bursting, and a brood coming out.
export const BOSS_FX = {
  shatter: [
    { effect: 'debris', delay: 330, dx: -30, dy: -30 },
    { effect: 'debris', delay: 330, dx: 30, dy: -30 },
    { effect: 'shockwave', delay: 330, dy: -30 },
  ],
  enrage: [{ effect: 'explosion', delay: 0, dy: -30 }, { effect: 'shockwave', delay: 0, dy: -30 }],
  hatch: [{ effect: 'burst', delay: 550 }],
};

export const STATUS_FX = {
  slow: { tint: 0x7fe9ff, crystals: 4 },
  burn: { tint: 0xff8a1f, emberRate: 12 }, // embers per second
  rage: { emberRate: 26 }, // not a status: the final boss's last phase
  stun: { color: 0xffe14d, stars: 3, spin: 3 }, // spin in rad/s
  // Highest priority first: which status colours the sprite when several apply.
  tintPriority: ['stun', 'burn', 'slow'],
};

// Continuous status emitters, emitted at the enemy's position at the matching
// STATUS_FX rate. Negative gravityY makes burn embers rise.
export const STATUS_EMIT_FX = {
  burn: {
    texture: 'fx-ember', tint: 0xff8a1f, lifespan: 700, quantity: 1,
    speed: { min: 0, max: 12 }, scale: { start: 0.55, end: 0 },
    alpha: { start: 0.9, end: 0 }, blendMode: 'ADD', gravityY: -90,
    spread: 0.7, // emit x offset reaches this fraction of the art's half-width either side
  },
  rage: {
    texture: 'fx-ember', tint: 0xff3b1f, lifespan: 900, quantity: 1,
    speed: { min: 0, max: 20 }, scale: { start: 0.8, end: 0 },
    alpha: { start: 0.9, end: 0 }, blendMode: 'ADD', gravityY: -130,
    spread: 0.8,
  },
};

// Geometry of the status overlays drawn on Enemy Graphics (px / ratios of def.radius).
export const STATUS_DRAW = {
  crystal: { inner: 2, length: 5, halfWidth: 2, alpha: 0.9, phase: Math.PI / 4 },  // frost shard: base offset from ring, tip length, base half-width
  star: { size: 5, outline: { width: 1, color: 0x2a1a10 }, orbitRatio: 1.0, lift: 6, squash: 0.4, tail: 0.7 }, // orbit ellipse centred `lift` px above the HP bar; tail = lower/upper tip ratio
  // Healer's cross: `arm` = half length, `thickness` of each stroke. Centred `lift`
  // px above the HP bar like the star orbit, so the stars circle round it.
  healBadge: { lift: 6, arm: 4, thickness: 3, outline: 1, color: 0x1faa4a, outlineColor: 0xffffff },
};

// Ring shown when a healer's pulse healed someone; its radius is the heal's own.
export const HEAL_RING = { color: 0x6effaa, width: 3, duration: 600 };
