// Test-only map for scene tests that need a road and pads but are not about a
// shipped map, so redrawing map 0 cannot break them. Swap it in for MAPS[0]:
//   vi.mock('../data/maps.js', async (importOriginal) => {
//     const { withFixtureMap } = await import('./fixtureMap.testutil.js');
//     return withFixtureMap(await importOriginal());
//   });
// Waves still come from MAP_WAVES[0], and the other maps stay the shipped ones.
const px = (x, y) => [x / 1280, y / 720];

// Pad indices. The road runs left to right, so BACK's rally point is behind
// HOME's and NEAR's is ahead of it.
export const BACK_PAD = 0;
export const SPARE_PAD = 1;
export const HOME_PAD = 2;
export const NEAR_PAD = 3; // 114 px from HOME, just inside two 60 px snaps

export const FIXTURE_MAP = {
  id: 0,
  name: 'Test Range',
  background: 0x000000,
  backgroundImage: 'test_range.png',
  storyKey: 'outpost_sigma',
  startGold: 130,
  startLives: 25,
  rewardMult: 0.5,
  waveCountdownSec: 30,
  waveCount: 10,
  maxTierAllowed: 2,
  roadRenderer: 'painted',
  waypoints: [px(0, 216), px(192, 216), px(384, 252), px(576, 360), px(768, 432), px(960, 432), px(1152, 360), px(1280, 360)],
  towerSlots: [px(440, 190), px(250, 330), px(700, 330), px(812, 350)],
};

export function withFixtureMap(real) {
  return { ...real, MAPS: [FIXTURE_MAP, ...real.MAPS.slice(1)] };
}
