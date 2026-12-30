#!/usr/bin/env node
// Snapshots simulateMap's results for every map × candidate strategy so the
// wave-timing refactor (#51) can prove its legacy 'onClear' mode reproduces
// today's numbers exactly. Re-run only to deliberately re-baseline. It was
// first captured on the pre-#51 simulator, which ignored `waveTiming`; passing
// 'onClear' keeps a re-run legacy now that the default is 'countdown'.
// The 8:* and 9:* entries were re-baselined on 2026-11-19 (#37) after the map
// economy changed, so for those maps the golden pins the current simulator's
// onClear mode, not the pre-#51 one.
// Maps 0, 3, 5, 8 and 9 were re-baselined on 2026-12-27: map 0 was redrawn, and pads on the
// others moved up to 27 px apart for the shared tower platform. Maps 1 and 2 followed on
// 2026-12-28, when they were redrawn, then 3, 4, 6 and 7. The old layouts of maps 4 and 7 live on in
// preRefactorMaps.json with their original numbers, which shows the simulator itself did not change.
// Never re-record that file.
import { writeFileSync } from 'node:fs';
import { MAPS } from '../src/data/maps.js';
import { MAP_WAVES } from '../src/data/waves.js';
import { simulateMap } from '../src/sim/simulate.js';
import { CANDIDATE_STRATEGIES, strategyLabel, strategyPlan } from '../src/sim/strategy.js';
import { withoutMenders } from '../src/sim/testWaves.js';

const OUT = new URL('../src/sim/__fixtures__/legacyGolden.json', import.meta.url);

const golden = {};
for (const map of MAPS) {
  const waves = MAP_WAVES[map.id];
  if (!waves) continue;
  for (const s of CANDIDATE_STRATEGIES) {
    golden[`${map.id}:${strategyLabel(s)}`] = simulateMap({ map, waves: withoutMenders(waves), buildPlan: strategyPlan(s), waveTiming: 'onClear' });
  }
}

writeFileSync(OUT, `${JSON.stringify(golden, null, 2)}\n`);
console.log(`wrote ${Object.keys(golden).length} keys to ${OUT.pathname}`);
