export const BOSS_MUSIC = { 4: 'boss-mid', 9: 'boss-final' };

/** Every track the menu (`'menu'`) or a map can play. */
export function musicKeysFor(id) {
  if (id === 'menu') return ['menu'];
  const boss = BOSS_MUSIC[id];
  return [`map-${id}-ambient`, `map-${id}-combat`, ...(boss ? [boss] : [])];
}
