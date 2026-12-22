// Which enemy a tower shoots. Shared by the live game and the headless balance
// simulator so a mode cannot mean one thing on screen and another in the sim.
import { targetMode } from '../data/targeting.js';

const first = (a, b) => b.waypointIndex - a.waypointIndex;
const last = (a, b) => first(b, a);
const strong = (a, b) => b.hp - a.hp || first(a, b);

// Squared distance: only the order matters.
const close = (tower) => {
  const d2 = (e) => (e.x - tower.x) ** 2 + (e.y - tower.y) ** 2;
  return (a, b) => d2(a) - d2(b) || first(a, b);
};

const FIXED = { first, last, strong };

// Negative means `a` is preferred. `tower` is only read by `close`.
export function compareTargets(modeId, tower) {
  const { id } = targetMode(modeId);
  return FIXED[id] ?? close(tower);
}

// A scan, not a sort: this runs for every ready tower every frame. Strict `< 0`
// leaves a full tie with the earlier enemy in the list.
export function pickTarget(modeId, tower, inRange) {
  const compare = compareTargets(modeId, tower);
  let best = null;
  for (const e of inRange) {
    if (!best || compare(e, best) < 0) best = e;
  }
  return best;
}
