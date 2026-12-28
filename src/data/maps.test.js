import { MAPS } from './maps.js';
import { MAP_WAVES } from './waves.js';
import { PathManager } from '../systems/PathManager.js';
import { PATH_STYLES } from '../systems/PathRenderer.js';

describe('MAPS', () => {
  const REQUIRED = [
    'id','name','background','pathColor','waypoints','startGold',
    'startLives','unlockCost','waveCount','maxTierAllowed','storyKey','blurb',
    'backgroundImage','pathRenderStyle','blockerVocab','blockerSeed','towerSlots',
    'rewardMult','overworldArt',
  ];
  const VALID_BLOCKER_VOCAB = ['crater','rocks','metal_bulkhead','asteroid','organic_spire','glowing_pool'];

  for (const map of MAPS) {
    it(`map ${map.id} has all required fields`, () => {
      for (const field of REQUIRED) expect(map).toHaveProperty(field);
    });

    it(`map ${map.id} waypoints are normalized 0-1 pairs`, () => {
      for (const [x, y] of map.waypoints) {
        expect(x).toBeGreaterThanOrEqual(0); expect(x).toBeLessThanOrEqual(1);
        expect(y).toBeGreaterThanOrEqual(0); expect(y).toBeLessThanOrEqual(1);
      }
    });

    it(`map ${map.id} backgroundImage is a .png filename`, () => {
      expect(typeof map.backgroundImage).toBe('string');
      expect(map.backgroundImage.length).toBeGreaterThan(0);
      expect(map.backgroundImage.endsWith('.png')).toBe(true);
    });

    it(`map ${map.id} pathRenderStyle is a supported style`, () => {
      expect(PATH_STYLES).toContain(map.pathRenderStyle);
    });

    it(`map ${map.id} blockerVocab is an array of supported types (may be empty)`, () => {
      expect(Array.isArray(map.blockerVocab)).toBe(true);
      // An empty vocab is valid — the map opts out of procedural blockers
      // (e.g. map 0, whose painted backdrop already has craters/rock mounds).
      for (const v of map.blockerVocab) {
        expect(typeof v).toBe('string');
        expect(VALID_BLOCKER_VOCAB).toContain(v);
      }
    });

    it(`map ${map.id} blockers (if present) are valid fixed placements`, () => {
      if (map.blockers === undefined) return; // optional field
      expect(Array.isArray(map.blockers)).toBe(true);
      for (const b of map.blockers) {
        expect(VALID_BLOCKER_VOCAB).toContain(b.type);
        expect(b.x).toBeGreaterThanOrEqual(0);
        expect(b.x).toBeLessThanOrEqual(1);
        expect(b.y).toBeGreaterThanOrEqual(0);
        expect(b.y).toBeLessThanOrEqual(1);
        if (b.scale !== undefined) expect(b.scale).toBeGreaterThan(0);
      }
    });

    it(`map ${map.id} blockerSeed is a number`, () => {
      expect(typeof map.blockerSeed).toBe('number');
      expect(Number.isFinite(map.blockerSeed)).toBe(true);
    });

    it(`map ${map.id} has a generous set of tower slots`, () => {
      expect(Array.isArray(map.towerSlots)).toBe(true);
      // Slots are placed hugging the path within tower range; every map gets a
      // generous reachable set (no longer the old fixed 6 + id count).
      expect(map.towerSlots.length).toBeGreaterThanOrEqual(8);
    });

    it(`map ${map.id} towerSlots are normalized 0-1 pairs`, () => {
      for (const [x, y] of map.towerSlots) {
        expect(x).toBeGreaterThanOrEqual(0); expect(x).toBeLessThanOrEqual(1);
        expect(y).toBeGreaterThanOrEqual(0); expect(y).toBeLessThanOrEqual(1);
      }
    });

    it(`map ${map.id} rewardMult is a number in (0, 1]`, () => {
      expect(typeof map.rewardMult).toBe('number');
      expect(map.rewardMult).toBeGreaterThan(0);
      expect(map.rewardMult).toBeLessThanOrEqual(1);
    });

    it(`map ${map.id} overworldArt is a .png filename`, () => {
      expect(typeof map.overworldArt).toBe('string');
      expect(map.overworldArt.endsWith('.png')).toBe(true);
    });
  }
});

describe('MAPS waveCountdownSec', () => {
  it('every waveCountdownSec is absent or an integer in (20, 120]', () => {
    for (const map of MAPS) {
      if (map.waveCountdownSec === undefined) continue;
      expect(Number.isInteger(map.waveCountdownSec), `map ${map.id}`).toBe(true);
      expect(map.waveCountdownSec, `map ${map.id}`).toBeGreaterThan(20);
      expect(map.waveCountdownSec, `map ${map.id}`).toBeLessThanOrEqual(120);
    }
  });
});

describe('MAPS waveCount', () => {
  it("every map's waveCount matches its wave table", () => {
    for (const map of MAPS) {
      expect(map.waveCount, `map ${map.id}`).toBe(MAP_WAVES[map.id].length);
    }
  });
});

describe('painted maps', () => {
  // Their road and pads are in the backdrop, so nothing at runtime would show a bad overlap.
  const painted = MAPS.filter(m => m.roadRenderer === 'painted');
  it('no pad touches the road or another pad', () => {
    expect(painted.map(m => m.id)).toContain(0);
    const ROAD_HALF = 24, PAD_R = 31;
    for (const map of painted) {
      const pm = new PathManager(map.waypoints, map.towerSlots, 1280, 720);
      pm.buildZones.forEach((z, i) => {
        const road = Math.min(...pm.path.map(p => Math.hypot(p.x - z.cx, p.y - z.cy)));
        expect(road, `map ${map.id} pad ${i} to road`).toBeGreaterThan(ROAD_HALF + PAD_R - 1);
        pm.buildZones.slice(i + 1).forEach(o => expect(Math.hypot(o.cx - z.cx, o.cy - z.cy)).toBeGreaterThan(2 * PAD_R));
      });
    }
  });
});
