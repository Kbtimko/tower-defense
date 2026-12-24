// Test-only. Some pins exist to show an old refactor changed no behaviour (#51
// wave timing, tier-4 abilities), so they play the tables they were recorded
// on. A mender is a one-for-one brute swap listed right after its brutes at the
// same interval, so turning it back gives the same spawn queue as before (#101).
export function withoutMenders(waves) {
  return waves.map(wave => wave.map(g => (g.type === 'mender' ? { ...g, type: 'brute' } : g)));
}
