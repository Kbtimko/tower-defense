// The healer enemy's pulse. Shared by the live game and the headless balance
// simulator so a heal cannot mean one thing on screen and another in the sim.
// The two store stun and HP differently, hence the injected accessors. Runs
// every frame, so nothing here allocates.
export function tickHealers(enemies, dt, { isStunned, heal, onPulse }) {
  for (const healer of enemies) {
    const spec = healer.def.heal;
    if (!spec || healer.dead || isStunned(healer)) continue;
    healer.healTimer = (healer.healTimer ?? 0) + dt;
    let healed = false;
    // Subtracted, not zeroed, so the pulse rate does not drift with frame length.
    while (healer.healTimer >= spec.interval) {
      healer.healTimer -= spec.interval;
      for (const target of enemies) {
        // Healers skip each other (and so themselves), or a pair would be unkillable.
        if (target.dead || target.def.heal || target.hp >= target.maxHp) continue;
        if (Math.hypot(target.x - healer.x, target.y - healer.y) > spec.radius) continue;
        heal(target, healer.maxHp * spec.fraction);
        healed = true;
      }
    }
    if (healed) onPulse?.(healer);
  }
}
