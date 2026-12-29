// The final boss's phases. Shared by the live game and the headless balance simulator,
// like healPulse.js, so a phase cannot mean one thing on screen and another in the sim.
// It only writes plain fields both of them read: `armor`, `speedMult`, `hurtMult` (damage
// she takes) and `hold` (seconds she stands still and does not fight).
import { ENEMY_DEFS } from '../data/enemies.js';

export function tickBosses(enemies, dt, { isStunned, spawn, onPhase, onHatch }) {
  // Counted up front: a brood is pushed onto this same list.
  for (let i = 0, n = enemies.length; i < n; i++) {
    const boss = enemies[i];
    const phases = boss.def.boss?.phases;
    if (!phases || boss.dead) continue;
    boss.phase ??= 0;
    boss.hold = Math.max(0, (boss.hold ?? 0) - dt);

    // One at a time, so a huge hit still plays the break. Never back: healing her does
    // not return the shell.
    while (boss.phase + 1 < phases.length && boss.hp <= phases[boss.phase + 1].below * boss.maxHp) {
      const next = phases[++boss.phase];
      boss.armor = next.armor;
      boss.speedMult = next.speedMult ?? 1;
      boss.hurtMult = next.hurtMult ?? 1;
      boss.hold = Math.max(boss.hold, next.hold ?? 0);
      boss.hatching = false;
      onPhase?.(boss, boss.phase);
    }

    const { hatch } = phases[boss.phase];
    if (!hatch || boss.hold > 0 || isStunned(boss)) continue;
    if (boss.hatching) {
      boss.hatching = false;
      // No gold: otherwise keeping her alive would be an income.
      hatch.spawn.forEach((type, k) => spawn(boss, { ...ENEMY_DEFS[type], reward: 0 }, k * hatch.gap));
      continue;
    }
    boss.hatchTimer = (boss.hatchTimer ?? 0) + dt;
    if (boss.hatchTimer < hatch.every) continue;
    boss.hatchTimer = 0;
    boss.hold = hatch.hold;
    boss.hatching = true;
    onHatch?.(boss);
  }
}

// The point `distance` px back down the road from `at`, so a brood comes out in a file.
export function backAlong(path, at, distance) {
  let { x, y, waypointIndex } = at;
  let rem = distance;
  while (rem > 0) {
    const d = Math.hypot(x - path[waypointIndex].x, y - path[waypointIndex].y);
    if (d > rem) {
      x += (path[waypointIndex].x - x) * rem / d; y += (path[waypointIndex].y - y) * rem / d;
      break;
    }
    ({ x, y } = path[waypointIndex]);
    rem -= d;
    if (waypointIndex === 0) break;
    waypointIndex--;
  }
  return { x, y, waypointIndex };
}
