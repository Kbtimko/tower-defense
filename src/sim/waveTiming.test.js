// Wave timing in the headless model (#51). The shipped game sends the next wave
// a countdown after the previous wave's last spawn, so waves can overlap; the
// legacy 'onClear' mode must still reproduce the pre-#51 numbers exactly,
// because calibration compares the two to keep every map no harder than today.
import { describe, it, expect } from 'vitest';
import { simulateMap } from './simulate.js';
import { bestStrategy, CANDIDATE_STRATEGIES, strategyLabel, strategyPlan } from './strategy.js';
import { findWinMultiplier } from './deficit.js';
import { MAPS } from '../data/maps.js';
import { MAP_WAVES } from '../data/waves.js';
import { ENEMY_DEFS } from '../data/enemies.js';
import golden from './__fixtures__/legacyGolden.json';
import frozen from './__fixtures__/preRefactorMaps.json';
import { withoutMenders } from './testWaves.js';

const pick = (obj, keys) => Object.fromEntries(keys.map(k => [k, obj[k]]));

// Only the keys the golden recorded: new log fields are allowed, changed old
// ones are not.
function legacyView(run, want) {
  const entryKeys = Object.keys(want.waveLog[0]);
  return { ...pick(run, Object.keys(want)), waveLog: run.waveLog.map(e => pick(e, entryKeys)) };
}

// The 8:* and 9:* entries were re-baselined on 2026-11-19 (#37) after the map
// economy changed, so for those maps the golden pins the current simulator's
// onClear mode, not the pre-#51 one.
// Maps 0, 3, 5, 8 and 9 were re-baselined on 2026-12-27: map 0 was redrawn, and pads on the
// others moved up to 27 px apart for the shared tower platform. Maps 1 and 2 followed on
// 2026-12-28, when they were redrawn, then 3, 4, 6 and 7. The old layouts of maps 4 and 7 live on in
// preRefactorMaps.json with their original numbers, which shows the simulator itself did not change.
// Never re-record that file. Map 9's entries were re-recorded with the final boss (#102), whose
// wave replaced four of its last six titans.
describe("waveTiming 'onClear' reproduces the pre-#51 simulator", () => {
  for (const map of MAPS) {
    const waves = MAP_WAVES[map.id];
    if (!waves) continue;
    for (const s of CANDIDATE_STRATEGIES) {
      const key = `${map.id}:${strategyLabel(s)}`;
      it(`onClear parity ${key}`, () => {
        const want = golden[key];
        const run = simulateMap({ map, waves: withoutMenders(waves), buildPlan: strategyPlan(s), waveTiming: 'onClear' });
        expect(legacyView(run, want)).toEqual(want);
      });
    }
  }

  for (const map of frozen.maps) {
    for (const s of CANDIDATE_STRATEGIES) {
      const key = `${map.id}:${strategyLabel(s)}`;
      it(`matches the original numbers on the old layout ${key}`, () => {
        const want = frozen.golden[key];
        const run = simulateMap({ map, waves: withoutMenders(MAP_WAVES[map.id]), buildPlan: strategyPlan(s), waveTiming: 'onClear' });
        expect(legacyView(run, want)).toEqual(want);
      });
    }
  }

  it('covers every golden key', () => {
    expect(Object.keys(golden)).toHaveLength(50);
  });

  it('keeps the legacy timeout quirks the golden never reaches', () => {
    // No golden run times out, so pin the timeout path directly: the bonus is
    // paid anyway, survivors carry into the next wave, and a timed-out final
    // wave still counts as won. Undefended corridor, 5-s cap, 25.6-s walk.
    const corridor = {
      id: 97, name: 'Corridor', startGold: 100, startLives: 30,
      rewardMult: 1, maxTierAllowed: 1,
      waypoints: [[0, 0.5], [0.5, 0.5], [1, 0.5]],
      towerSlots: [[0.5, 0.5]],
    };
    const waves = [
      [{ type: 'drone', count: 1, interval: 900 }],
      [{ type: 'drone', count: 1, interval: 900 }],
    ];
    const r = simulateMap({
      map: corridor, waves, buildPlan: () => [], hero: null,
      maxSecondsPerWave: 5, waveTiming: 'onClear',
    });
    expect(r.won).toBe(true);
    expect(r.livesRemaining).toBe(30);
    expect(r.waveLog.map(e => e.timedOut)).toEqual([true, true]);
    expect(r.timeouts).toBe(2);     // proves the counter the countdown tests hold at 0 can count
    expect(r.goldFinal).toBe(corridor.startGold + 2 * 38);
    expect(r.waveLog[1].overlapped).toBe(1);
  });
});

describe("waveTiming 'countdown'", () => {
  const plan = strategyPlan(CANDIDATE_STRATEGIES[0]);

  it('countdown sends at spawnsDone + L', () => {
    // dt = 1/32 s is exact in binary (31.25 ms), so 30 s is exactly 960 ticks.
    // At the default 1/30 s the summed float overshoots and the count lands one
    // tick either side, which would hide an off-by-one-tick start.
    const dt = 1 / 32;
    const tickMs = dt * 1000;
    const map = { ...MAPS[0], waveCountdownSec: 30 };
    const r = simulateMap({ map, waves: MAP_WAVES[0], buildPlan: plan, dt });
    expect(r.waveLog.length).toBeGreaterThan(2);
    expect(r.timeouts).toBe(0);
    for (let n = 0; n + 1 < r.waveLog.length; n++) {
      const gap = r.waveLog[n + 1].sentAtMs - r.waveLog[n].spawnsDoneAtMs;
      // Never early, and late by less than one tick: a countdown ticked on its
      // own start frame would send one tick short of 30 s.
      expect(gap).toBeGreaterThanOrEqual(30000 - 1e-6);
      expect(gap).toBeLessThan(30000 + tickMs);
    }
  });

  it('overlap happens', () => {
    const map = { ...MAPS[0] };
    delete map.waveCountdownSec;
    const r = simulateMap({ map, waves: MAP_WAVES[0], buildPlan: plan });
    expect(r.timeouts).toBe(0);
    expect(r.overlapSends).toBeGreaterThan(0);
    expect(r.waveLog.some(e => e.overlapped > 0)).toBe(true);
  });

  it('clear bonus per board-clear', () => {
    // No defence at all, and a drone needs ~25.6 s to walk 1280 px — longer
    // than the 20-s default countdown — so wave 2 is sent while wave 1's drone
    // is still on the board and the two leave it together: one board-clear.
    const corridor = {
      id: 98, name: 'Corridor', startGold: 100, startLives: 30,
      rewardMult: 0.7, maxTierAllowed: 1,
      waypoints: [[0, 0.5], [0.5, 0.5], [1, 0.5]],
      towerSlots: [[0.5, 0.5]],
    };
    const waves = [
      [{ type: 'drone', count: 1, interval: 900 }],
      [{ type: 'drone', count: 1, interval: 900 }],
    ];
    const r = simulateMap({ map: corridor, waves, buildPlan: () => [], hero: null });
    expect(r.waveLog[1].overlapped).toBe(1);
    expect(r.kills).toBe(0);
    expect(r.boardClears).toBe(1);
    expect(r.timeouts).toBe(0);
    expect(r.goldFinal).toBe(corridor.startGold + Math.round(38 * corridor.rewardMult));
  });

  it('starts the countdown when the board clears on the spawns-done frame', () => {
    // The hero stands on the spawn point with an absurd damageMult, so each
    // one-drone wave dies on the tick it spawns: the queue empties and the
    // board clears on the same frame, after which the wave is no longer
    // active. The countdown must still start then (spec R3), so wave 2 goes
    // out at spawnsDone + 20 s — not at the 240-s timeout, which would also
    // pay a second bonus for the same clear.
    const dt = 1 / 32;      // exact ticks, as in the 30-s test
    const corridor = {
      id: 96, name: 'Corridor', startGold: 100, startLives: 30,
      rewardMult: 1, maxTierAllowed: 1,
      waypoints: [[0, 0.5], [0.5, 0.5], [1, 0.5]],
      towerSlots: [[0.5, 0.5]],
    };
    const waves = [
      [{ type: 'drone', count: 1, interval: 900 }],
      [{ type: 'drone', count: 1, interval: 900 }],
    ];
    const r = simulateMap({
      map: corridor, waves, buildPlan: () => [], dt,
      hero: { id: 'rael', progress: 0 }, damageMult: 1e6,
    });
    const [w1, w2] = r.waveLog;
    expect(w1.spawnsDoneAtMs).toBe(dt * 1000);             // died on its spawn tick
    expect(w1.rewardAliveAtSpawnsDone).toBe(0);
    expect(w2.sentAtMs - w1.spawnsDoneAtMs).toBe(20000);
    expect(r.timeouts).toBe(0);
    expect(r.won).toBe(true);
    expect(r.boardClears).toBe(2);
    expect(r.goldFinal).toBe(corridor.startGold + 2 * 38 + 2 * ENEMY_DEFS.drone.reward);
  });

  it('never advances a shipped map by timeout', () => {
    for (const map of MAPS) {
      const waves = MAP_WAVES[map.id];
      if (!waves) continue;
      for (const s of CANDIDATE_STRATEGIES) {
        expect(simulateMap({ map, waves, buildPlan: strategyPlan(s) }).timeouts, `${map.id}:${strategyLabel(s)}`).toBe(0);
      }
    }
  });

  it('logs spawns-done reward before rewardMult, in both modes', () => {
    // Wave 1 of map 0 is a single enemy type; everything spawned is alive at
    // the last spawn unless already killed, so the sum is a whole multiple of
    // that type's base reward (and rewardMult 0.35 would break the multiple).
    const rewards = new Set(MAP_WAVES[0][0].map(g => ENEMY_DEFS[g.type].reward));
    expect(rewards.size).toBe(1);
    const [reward] = rewards;
    for (const waveTiming of ['onClear', 'countdown']) {
      const r = simulateMap({ map: MAPS[0], waves: MAP_WAVES[0], buildPlan: plan, waveTiming });
      if (waveTiming === 'countdown') expect(r.timeouts).toBe(0);
      const first = r.waveLog[0];
      expect(first.sentAtMs).toBe(0);
      expect(first.spawnsDoneAtMs).toBeGreaterThan(0);
      expect(first.rewardAliveAtSpawnsDone).toBeGreaterThan(0);
      expect(first.rewardAliveAtSpawnsDone % reward).toBe(0);
    }
  });
});

describe('findWinMultiplier forwards waveTiming', () => {
  it("probes in the mode it is given", () => {
    // Map 0 at the default 20-s countdown is lost at 1x but won under
    // 'onClear' (golden): the precondition makes the fixture prove it can tell.
    const map = { ...MAPS[0] };
    delete map.waveCountdownSec;
    const buildPlan = strategyPlan(CANDIDATE_STRATEGIES[0]);
    expect(golden[`0:${strategyLabel(CANDIDATE_STRATEGIES[0])}`].won).toBe(true);
    expect(simulateMap({ map, waves: MAP_WAVES[0], buildPlan }).won).toBe(false);
    expect(findWinMultiplier(map, MAP_WAVES[0], { buildPlan, waveTiming: 'onClear' })).toBe(1);
  });
});

describe('bestStrategy forwards waveTiming', () => {
  it("returns the legacy run for the best strategy under 'onClear'", () => {
    const map = MAPS[0];
    const { best } = bestStrategy(map, withoutMenders(MAP_WAVES[0]), { waveTiming: 'onClear' });
    const want = golden[`${map.id}:${strategyLabel(best.strategy)}`];
    expect(legacyView(best.run, want)).toEqual(want);
  });

  it("probes every candidate's multiplier under 'onClear' too", () => {
    // Field deleted so the 20-s default applies whatever Task 4 calibrates.
    // Precondition: the two modes disagree on map 0's default strategy, so a
    // multiplier probed in the wrong mode cannot match by coincidence.
    const map = { ...MAPS[0] };
    delete map.waveCountdownSec;
    const waves = MAP_WAVES[0];
    const probe = (strategy, waveTiming) =>
      findWinMultiplier(map, waves, { buildPlan: strategyPlan(strategy), waveTiming });
    expect(probe(CANDIDATE_STRATEGIES[0], 'countdown')).not.toBe(probe(CANDIDATE_STRATEGIES[0], 'onClear'));
    const { results } = bestStrategy(map, waves, { waveTiming: 'onClear' });
    for (const r of results) expect(r.multiplier).toBe(probe(r.strategy, 'onClear'));
  });
});
