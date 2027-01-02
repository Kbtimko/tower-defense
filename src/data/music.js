export const BOSS_MUSIC = { 5: 'boss-mid', 9: 'boss-final' };

// The enemy whose arrival starts the map's boss track.
export const BOSS_MUSIC_CUE = { 5: 'titan', 9: 'overmind' };

/** Every track the menu (`'menu'`) or a map can play. */
export function musicKeysFor(id) {
  if (id === 'menu') return ['menu'];
  const boss = BOSS_MUSIC[id];
  return [`map-${id}-ambient`, `map-${id}-combat`, ...(boss ? [boss] : [])];
}
