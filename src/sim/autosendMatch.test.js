import { describe, it, expect } from 'vitest';
import { matchesBefore, afterSame } from './autosendMatch.js';
import { bestStrategy } from './strategy.js';
import { MAPS } from '../data/maps.js';
import { MAP_WAVES } from '../data/waves.js';

const run = (lives, won = true) => ({ won, livesRemaining: lives, wavesSurvived: 10, totalWaves: 10 });
const r = (multiplier, lives) => ({ multiplier, run: run(lives, multiplier !== null) });

describe('matchesBefore', () => {
  it('needing more damage than before is a mismatch; null is infinity', () => {
    expect(matchesBefore(r(1, 10), r(1.5, 10), 20)).toBe(false);
    expect(matchesBefore(r(1.5, 10), r(null, 0), 20)).toBe(false);
    expect(matchesBefore(r(null, 0), r(null, 0), 20)).toBe(true);
  });
  it('both winning at 1x tolerates one life lost, not two', () => {
    expect(matchesBefore(r(1, 10), r(1, 9), 20)).toBe(true);
    expect(matchesBefore(r(1, 10), r(1, 8), 20)).toBe(false);
  });
  it('a harder verdict band is a mismatch', () => {
    // 6 -> 5 lives of 20 is OK -> PUNISHING (25% kept)
    expect(matchesBefore(r(1, 6), r(1, 5), 20)).toBe(false);
  });
  it('an easier map matches', () => {
    expect(matchesBefore(r(1, 10), r(1, 19), 20)).toBe(true);
  });
});

// The calibration invariant (scripts/balance.mjs), held on the one map whose
// menders broke it: with them, auto-send at the old 29 s was far harder than
// send-on-clear. Its wave table and countdown have to move together.
describe('countdown calibration (#101)', () => {
  // Map 3 first showed the problem; 4 to 9 were re-tuned with it when their roads were redrawn.
  it.each([3, 4, 5, 6, 7, 8, 9])('map %i: auto-send is no harder than send-on-clear, for both strategies', (id) => {
    const map = MAPS[id], waves = MAP_WAVES[id];
    const before = bestStrategy(map, waves, { waveTiming: 'onClear' }).best;
    const after = bestStrategy(map, waves, { waveTiming: 'countdown' }).best;
    expect(matchesBefore(before, after, map.startLives), 'best strategy').toBe(true);
    const same = afterSame(map, waves, before.strategy);
    expect(matchesBefore(before, same, map.startLives), 'same strategy').toBe(true);
  }, 30000); // whole-map simulations: the 5 s default is tight on a loaded machine
});
