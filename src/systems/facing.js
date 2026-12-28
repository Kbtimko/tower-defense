// Pure facing resolution for entities that derive their direction from a
// PIXEL delta along the path (enemies). Hero passes a ±1 unit straight to
// EntitySprite.setFacing instead, so this deadzone must stay at the enemy
// call site rather than inside setFacing.
//
// Why a deadzone at all: the dense path is a sampled Catmull-Rom curve, and at
// a tight bend it genuinely backtracks 13-26px in x before carrying on. That is
// a real leftward delta, not sampling noise, so looking further ahead does NOT
// remove it -- measured against the shipped maps a longer look-ahead left the
// flip count unchanged. Ignoring deltas smaller than a sprite's width does:
// a drone crossing map 6 mirrored 11 times before, and once after.
export const FACING_DEADZONE_PX = 8;

// How far down the road an enemy looks to pick its facing. The next path sample alone is
// not enough: where waypoints sit close together (a tight loop) samples are 6-7px apart,
// under the deadzone, so the enemy would never turn and would walk the loop backwards.
export const FACING_LOOK_PX = 32;
// Sideways share of that look needed to turn, so a mostly vertical stretch that sways
// a little does not mirror the sprite. Measured on every map: 26 of 32 flips only at real turns.
export const FACING_TURN_PX = 26;

// First path point at least FACING_LOOK_PX away from (x, y), or the end of the road.
export function facingTarget(path, waypointIndex, x, y) {
  let i = Math.min(waypointIndex + 1, path.length - 1);
  while (i < path.length - 1 && Math.hypot(path[i].x - x, path[i].y - y) < FACING_LOOK_PX) i++;
  return path[i];
}

// Returns the delta to face, or 0 meaning "keep the current facing" (which is
// already setFacing's no-op signal). A genuine turn is hundreds of px, orders
// of magnitude past the deadzone, so real direction changes still register.
export function facingDirX(dirX, deadzonePx = FACING_DEADZONE_PX) {
  return Math.abs(dirX) >= deadzonePx ? dirX : 0;
}
