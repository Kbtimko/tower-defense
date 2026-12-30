export const MAPS = [
  {
    id: 0,
    name: 'Outpost Sigma',
    background: 0x1a2e1a,
    pathColor: 0x7a6040,
    // Broad bends that use the whole board, pads in clear ground beside them. Road and pads are
    // painted into the backdrop from this data: moving either means re-rendering it (scripts/blender/README.md).
    waypoints: [[0,0.2847],[0.1172,0.2778],[0.2344,0.2569],[0.3125,0.3472],[0.3086,0.5208],[0.2266,0.6319],[0.2109,0.7778],[0.2969,0.8681],[0.4219,0.8472],[0.5,0.7222],[0.5,0.5417],[0.5078,0.3472],[0.5938,0.2292],[0.7109,0.2431],[0.7695,0.3889],[0.7422,0.5556],[0.7695,0.7222],[0.8672,0.7778],[1,0.7569]],
    startGold: 130,
    startLives: 25,
    overworldArt: 'overworld_0_outpost_sigma.png',
    // Pads stand clear of the wider road, so each covers less of it than on the old layout;
    // 0.42 brings the simulator back to the old layout's 72% of lives kept.
    rewardMult: 0.42,
    // waveCountdownSec = calibrated so auto-send overlap leaves sim difficulty no harder than send-on-clear (#51).
    waveCountdownSec: 35,
    unlockCost: 0,
    waveCount: 10,
    maxTierAllowed: 2,
    storyKey: 'outpost_sigma',
    blurb: "Earth's last forward base. Hold the line or lose everything.",
    backgroundImage: 'map_0_outpost_sigma_v2.png',
    // Colour grade + vignette (roadmap 1.4; art bible §2 biome moods): warm, soft, clean — the tutorial should feel safe.
    grade: { tint: [1.04, 1.00, 0.94], contrast: 0.95, saturation: 0.95, brightness: 1.0, vignette: 0.25 },
    pathRenderStyle: 'planet-road',
    roadRenderer: 'painted',
    // No auto-placed blockers — the painted backdrop already has craters/rock mounds.
    blockerVocab: [],
    blockerSeed: 7341,
    // Painted craters channel the path on their own; no procedural pinch mounds needed.
    blockers: [],
    ambientFx: { family: 'dust', seed: 7341 },
    towerSlots: [[0.2516,0.3639],[0.1531,0.3694],[0.2578,0.7569],[0.3656,0.7861],[0.4516,0.6278],[0.5641,0.3722],[0.7016,0.3417],[0.55,0.6111],[0.8,0.6222],[0.8812,0.6889]],
  },
  {
    id: 1,
    name: 'Lunar Gate',
    background: 0x1e1e2e,
    pathColor: 0x6a5a5a,
    waypoints: [[0,0.2639],[0.1172,0.2444],[0.3125,0.2167],[0.5313,0.2111],[0.6953,0.2389],[0.7695,0.3417],[0.6953,0.4472],[0.5,0.475],[0.3125,0.4806],[0.2047,0.5278],[0.1656,0.6319],[0.2109,0.7389],[0.375,0.7778],[0.5938,0.7611],[0.7813,0.7014],[0.8828,0.6111],[1,0.5833]],
    startGold: 130,
    startLives: 20,
    overworldArt: 'overworld_1_lunar_gate.png',
    rewardMult: 0.27,
    // waveCountdownSec = calibrated so auto-send overlap leaves sim difficulty no harder than send-on-clear (#51).
    waveCountdownSec: 46,
    unlockCost: 0,
    waveCount: 10,
    maxTierAllowed: 2,
    storyKey: 'lunar_gate',
    blurb: 'The gateway to the moon is under siege. Defend the transit hub.',
    backgroundImage: 'map_1_lunar_gate_v2.png',
    // Colour grade + vignette (roadmap 1.4; art bible §2 biome moods): cool grey, high-key. The painted
    // backdrop already carries the mood, so the grade only nudges it.
    grade: { tint: [0.98, 1.00, 1.03], contrast: 1.02, saturation: 0.95, brightness: 1.02, vignette: 0.18 },
    pathRenderStyle: 'lunar-road',
    roadRenderer: 'painted',
    blockerVocab: [],
    blockerSeed: 4291,
    ambientFx: { family: 'dust', seed: 4291 },
    towerSlots: [[0.1406,0.3333],[0.3672,0.3167],[0.5156,0.3667],[0.6781,0.3417],[0.8203,0.2861],[0.7812,0.5444],[0.2578,0.6319],[0.4062,0.5861],[0.5625,0.6528],[0.1141,0.6944]],
  },
  {
    id: 2,
    name: 'The Crater',
    background: 0x1e1e1e,
    pathColor: 0x808080,
    waypoints: [[0,0.2403],[0.1102,0.2194],[0.2047,0.2903],[0.2148,0.4597],[0.2547,0.65],[0.3602,0.8],[0.5,0.8347],[0.625,0.7653],[0.6852,0.6],[0.6852,0.4194],[0.7352,0.25],[0.8297,0.2153],[0.9,0.3306],[0.9148,0.5],[1,0.5806]],
    // Hand-picked, not derived -- and KEPT as an on-ramp decision (#36, G4,
    // 2026-11-19). The best-of-5 sim keeps 90% of lives here, exactly the TOO
    // EASY line, but the on-ramp is meant to be generous and #18 pinned it. The
    // sim cannot fine-tune it anyway: reward 0.36 drops it to 15% and start 150
    // to 40%, so any retune waits on a human playtest (#30). 170/0.40 is the
    // most stable cell the original sweep found (a plateau at 165/170/175g).
    startGold: 170,
    startLives: 20,
    overworldArt: 'overworld_2_the_crater.png',
    rewardMult: 0.42,
    // waveCountdownSec = calibrated so auto-send overlap leaves sim difficulty no harder than send-on-clear (#51).
    waveCountdownSec: 32,
    unlockCost: 0,
    waveCount: 12,
    maxTierAllowed: 3,
    storyKey: 'the_crater',
    blurb: 'A lunar crater makes a natural fortress — or a killing field.',
    backgroundImage: 'map_2_the_crater_v2.png',
    // Colour grade + vignette (roadmap 1.4; art bible §2 biome moods): bare stone, deeper shadows. The
    // painted backdrop already carries the mood, so the grade only nudges it.
    grade: { tint: [1.00, 1.00, 1.01], contrast: 1.05, saturation: 1.00, brightness: 1.00, vignette: 0.25 },
    pathRenderStyle: 'lunar-road',
    roadRenderer: 'painted',
    blockerVocab: [],
    blockerSeed: 5582,
    ambientFx: { family: 'dust', seed: 5582 },
    towerSlots: [[0.1055,0.3181],[0.1531,0.4472],[0.2672,0.3722],[0.2852,0.5389],[0.3672,0.6861],[0.4844,0.7278],[0.5906,0.6528],[0.625,0.5194],[0.6234,0.3833],[0.7891,0.3333],[0.8516,0.4583]],
  },
  {
    id: 3,
    name: 'Orbital Station',
    background: 0x0a1a2a,
    pathColor: 0x4a7a8a,
    waypoints: [[0,0.2292],[0.1953,0.2153],[0.4375,0.2083],[0.6875,0.2153],[0.8203,0.2917],[0.8672,0.4792],[0.8203,0.6736],[0.6875,0.7431],[0.4688,0.7361],[0.2813,0.7292],[0.1758,0.6319],[0.1758,0.5139],[0.2813,0.4514],[0.4375,0.4514],[0.582,0.4653]],
    // Economy derived, not hand-picked -- see
    // docs/superpowers/specs/2026-09-22-campaign-economy-ramp-design.md
    // 12 slots: cheap board 720, fully-upgraded board 2280 (tier-3 cap).
    // startGold  = 25% of the cheap board, so the opening hand scales with the
    //              board instead of shrinking.
    // rewardMult = solves gold ceiling = 55% of the fully-upgraded board.
    startGold: 180,
    startLives: 18,
    overworldArt: 'overworld_3_orbital_station.png',
    rewardMult: 0.40,
    // waveCountdownSec = calibrated so auto-send overlap leaves sim difficulty no harder than send-on-clear (#51).
    waveCountdownSec: 50,
    unlockCost: 0,
    waveCount: 12,
    maxTierAllowed: 3,
    storyKey: 'orbital_station',
    blurb: 'Enemy forces have boarded our orbital station. Repel them before they reach the core.',
    backgroundImage: 'map_3_orbital_station_v2.png',
    // Colour grade + vignette (roadmap 1.4; art bible §2 biome moods): teal steel, crisp. Softened: the
    // painted backdrop already carries the mood.
    grade: { tint: [0.98, 1.01, 1.02], contrast: 1.04, saturation: 1.00, brightness: 1.02, vignette: 0.22 },
    pathRenderStyle: 'station-road',
    roadRenderer: 'painted',
    blockerVocab: [],
    blockerSeed: 9182,
    ambientFx: { family: 'electrical', seed: 9182 },
    towerSlots: [[0.168,0.3333],[0.2617,0.3333],[0.3555,0.3333],[0.4492,0.3333],[0.543,0.3375],[0.2617,0.5903],[0.3555,0.6],[0.4492,0.6028],[0.543,0.6083],[0.6641,0.6389],[0.7813,0.5972],[0.793,0.4028]],
  },
  {
    id: 4,
    name: 'Asteroid Belt',
    background: 0x1a1208,
    pathColor: 0x7a5a2a,
    waypoints: [[0,0.7431],[0.0938,0.7319],[0.207,0.6833],[0.3586,0.5681],[0.3992,0.4722],[0.4031,0.3569],[0.3703,0.2556],[0.3094,0.1958],[0.2375,0.1958],[0.1766,0.2556],[0.1437,0.3569],[0.1477,0.4722],[0.1883,0.5681],[0.3359,0.6764],[0.4258,0.6042],[0.5,0.5],[0.5742,0.3958],[0.6641,0.3236],[0.8117,0.4319],[0.8523,0.5278],[0.8562,0.6431],[0.8234,0.7444],[0.7625,0.8042],[0.6906,0.8042],[0.6297,0.7444],[0.5969,0.6431],[0.6008,0.5278],[0.6414,0.4319],[0.793,0.3167],[0.9063,0.2681],[1,0.2569]],
    // Economy derived, not hand-picked -- see
    // docs/superpowers/specs/2026-09-22-campaign-economy-ramp-design.md
    // 13 slots: cheap board 780, fully-upgraded board 4030 (tier-4 cap).
    // startGold  = ~25% of the cheap board, so the opening hand scales with the
    //              board instead of shrinking.
    // rewardMult = solves gold ceiling = 55% of the fully-upgraded board.
    startGold: 200,
    startLives: 18,
    overworldArt: 'overworld_4_asteroid_belt.png',
    rewardMult: 0.47,
    // waveCountdownSec = calibrated so auto-send overlap leaves sim difficulty no harder than send-on-clear (#51).
    waveCountdownSec: 50,
    unlockCost: 0,
    waveCount: 14,
    maxTierAllowed: 4,
    storyKey: 'asteroid_belt',
    blurb: 'Mining platforms in the asteroid belt are now frontline battlefields.',
    backgroundImage: 'map_4_asteroid_belt_v2.png',
    // Colour grade + vignette (roadmap 1.4; art bible §2 biome moods): neutral, dark edges. Softened: the
    // painted backdrop already carries the mood.
    grade: { tint: [1.01, 1.00, 1.01], contrast: 1.04, saturation: 1.00, brightness: 1.01, vignette: 0.26 },
    pathRenderStyle: 'space-lane',
    roadRenderer: 'painted',
    blockerVocab: [],
    blockerSeed: 6453,
    ambientFx: { family: 'stars', seed: 6453 },
    towerSlots: [[0.2734,0.3028],[0.3266,0.3528],[0.3266,0.4528],[0.2734,0.5028],[0.2203,0.4528],[0.2203,0.3528],[0.7266,0.6972],[0.6734,0.6472],[0.6734,0.5472],[0.7266,0.4972],[0.7797,0.5472],[0.7797,0.6472],[0.5,0.6528]],
  },
  {
    id: 5,
    name: "Titan's Reach",
    background: 0x1a0a00,
    pathColor: 0x8a3a1a,
    waypoints: [[0,0.1528],[0.3945,0.1528],[0.4063,0.2042],[0.2656,0.4347],[0.2766,0.475],[0.6062,0.3861],[0.6188,0.4306],[0.4828,0.6806],[0.4953,0.7222],[0.8016,0.625],[0.8195,0.6736],[0.7664,0.8125],[0.7852,0.875],[1,0.875]],
    // Economy derived, not hand-picked -- see
    // docs/superpowers/specs/2026-09-22-campaign-economy-ramp-design.md
    // 14 slots: cheap board 840, fully-upgraded board 4340 (tier-4 cap).
    // startGold  = 25% of the cheap board, so the opening hand scales with the
    //              board instead of shrinking.
    // rewardMult = OVERRIDDEN from the derived 0.57. Map 5 has a bigger board
    //              than map 4 (14 slots vs 13) but less enemy HP and less raw
    //              kill income, so pegging gold to the board over-funds it --
    //              0.57 would make this the richest map in the campaign bar
    //              map 0 and break the gold-per-HP decline across maps 3-9.
    //              0.51 pins map 5's gold/HP just under map 4's, keeping that
    //              decline monotonic.
    startGold: 210,
    startLives: 15,
    overworldArt: 'overworld_5_titans_reach.png',
    rewardMult: 0.51,
    // waveCountdownSec = calibrated so auto-send overlap leaves sim difficulty no harder than send-on-clear (#51).
    waveCountdownSec: 46,
    unlockCost: 0,
    waveCount: 14,
    maxTierAllowed: 4,
    storyKey: 'titans_reach',
    blurb: "Titan's surface is hostile. So are its new inhabitants — the Titans have arrived.",
    backgroundImage: 'map_5_titans_reach_v2.png',
    // Colour grade + vignette (roadmap 1.4; art bible §2 biome moods): amber haze. Softened: the
    // painted backdrop already carries the mood.
    grade: { tint: [1.02, 1.00, 0.97], contrast: 1.02, saturation: 1.00, brightness: 1.02, vignette: 0.24 },
    pathRenderStyle: 'planet-road',
    roadRenderer: 'painted',
    blockerVocab: [],
    blockerSeed: 1709,
    ambientFx: { family: 'dust', seed: 1709 },
    towerSlots: [[0.2578,0.2778],[0.1797,0.2778],[0.4844,0.2639],[0.5625,0.2361],[0.168,0.4167],[0.1797,0.5556],[0.3789,0.5806],[0.457,0.55],[0.3008,0.6056],[0.6563,0.5167],[0.7305,0.4792],[0.6016,0.7847],[0.6797,0.7569],[0.5313,0.8125]],
  },
  {
    id: 6,
    name: 'Deep Space Corridor',
    background: 0x060618,
    pathColor: 0x3a3a7a,
    waypoints: [[0,0.6389],[0.0781,0.6319],[0.1422,0.4931],[0.15,0.2708],[0.2219,0.1806],[0.2938,0.2708],[0.2953,0.4931],[0.3,0.7083],[0.3953,0.8056],[0.4906,0.7083],[0.4953,0.4931],[0.4969,0.2708],[0.5687,0.1806],[0.6406,0.2708],[0.6422,0.4931],[0.6484,0.7083],[0.7272,0.8056],[0.8044,0.6944],[0.8512,0.5347],[1,0.4931]],
    // Economy derived, not hand-picked -- see
    // docs/superpowers/specs/2026-09-22-campaign-economy-ramp-design.md
    // 15 slots: cheap board 900, fully-upgraded board 4650 (tier-4 cap).
    // startGold  = ~25% of the cheap board, so the opening hand scales with the
    //              board instead of shrinking (this map used to open with not
    //              enough for two towers).
    // rewardMult = solves gold ceiling = 55% of the fully-upgraded board.
    startGold: 230,
    startLives: 15,
    overworldArt: 'overworld_6_deep_space_corridor.png',
    rewardMult: 0.47,
    // waveCountdownSec = calibrated so auto-send overlap leaves sim difficulty no harder than send-on-clear (#51).
    waveCountdownSec: 59,
    unlockCost: 0,
    waveCount: 15,
    maxTierAllowed: 4,
    storyKey: 'deep_space_corridor',
    blurb: 'The corridor leads deep into alien-controlled space. No rescue is coming.',
    backgroundImage: 'map_6_deep_space_corridor_v2.png',
    // Colour grade + vignette (roadmap 1.4; art bible §2 biome moods): blue-violet, cold. Softened: the
    // painted backdrop already carries the mood.
    grade: { tint: [1.00, 0.99, 1.03], contrast: 1.04, saturation: 1.00, brightness: 1.02, vignette: 0.28 },
    pathRenderStyle: 'station-road',
    roadRenderer: 'painted',
    blockerVocab: [],
    blockerSeed: 8924,
    ambientFx: { family: 'electrical', seed: 8924 },
    towerSlots: [[0.082,0.4583],[0.0875,0.3194],[0.2219,0.3264],[0.2219,0.4653],[0.2203,0.6042],[0.3547,0.4583],[0.3641,0.6319],[0.4359,0.6319],[0.4406,0.4583],[0.5687,0.3264],[0.5687,0.4653],[0.5672,0.6042],[0.7047,0.4583],[0.7109,0.6319],[0.8942,0.625]],
  },
  {
    id: 7,
    name: 'The Void Frontier',
    background: 0x030308,
    pathColor: 0x2a2a4a,
    waypoints: [[1,0.1458],[0.8594,0.1319],[0.5469,0.1181],[0.2969,0.1319],[0.1484,0.2361],[0.0859,0.4931],[0.1484,0.75],[0.2969,0.8611],[0.5469,0.8778],[0.7969,0.8681],[0.8906,0.8125],[0.8984,0.7083],[0.8203,0.6389],[0.5469,0.6361],[0.3594,0.625],[0.2578,0.5556],[0.2578,0.4306],[0.3594,0.3611],[0.5469,0.3542],[0.8203,0.3694],[0.9063,0.3958],[1,0.4333]],
    // Economy derived, not hand-picked -- see
    // docs/superpowers/specs/2026-09-22-campaign-economy-ramp-design.md
    // 16 slots: cheap board 960, fully-upgraded board 4960 (tier-4 cap).
    // startGold  = 25% of the cheap board, so the opening hand scales with the
    //              board instead of shrinking.
    // rewardMult = solves gold ceiling = 55% of the fully-upgraded board.
    startGold: 240,
    startLives: 12,
    overworldArt: 'overworld_7_the_void_frontier.png',
    rewardMult: 0.44,
    // waveCountdownSec = calibrated so auto-send overlap leaves sim difficulty no harder than send-on-clear (#51).
    waveCountdownSec: 62,
    unlockCost: 0,
    waveCount: 15,
    maxTierAllowed: 4,
    storyKey: 'the_void_frontier',
    blurb: 'Beyond the frontier, all navigation beacons are dark. We are alone out here.',
    backgroundImage: 'map_7_the_void_frontier_v2.png',
    // Colour grade + vignette (roadmap 1.4; art bible §2 biome moods): near-black, cold — 0.6 vignette crushed the nebula and dimmed edge pads. Softened: the
    // painted backdrop already carries the mood.
    grade: { tint: [0.99, 0.99, 1.03], contrast: 1.05, saturation: 1.00, brightness: 1.03, vignette: 0.30 },
    pathRenderStyle: 'space-lane',
    roadRenderer: 'painted',
    blockerVocab: [],
    blockerSeed: 3217,
    ambientFx: { family: 'stars', seed: 3217 },
    towerSlots: [[0.7813,0.2444],[0.6953,0.2403],[0.6094,0.2375],[0.5234,0.2361],[0.4375,0.2375],[0.3516,0.2486],[0.2656,0.2889],[0.1953,0.3819],[0.1719,0.5069],[0.1914,0.6319],[0.2539,0.7181],[0.3438,0.7542],[0.4375,0.7583],[0.5313,0.7583],[0.625,0.7583],[0.8281,0.7583]],
  },
  {
    id: 8,
    name: 'Enemy Homeworld',
    background: 0x100818,
    pathColor: 0x5a2a6a,
    waypoints: [[0.3438,0.6111],[0.5,0.6139],[0.6484,0.6111],[0.7266,0.5556],[0.7266,0.4444],[0.6563,0.3778],[0.4688,0.3722],[0.2813,0.3778],[0.1719,0.4444],[0.1289,0.6111],[0.1719,0.7778],[0.2813,0.85],[0.5,0.8583],[0.7188,0.85],[0.8359,0.7778],[0.8828,0.6111],[0.8828,0.3472],[0.8281,0.1944],[0.7031,0.1389],[0.4688,0.1319],[0.2344,0.1361],[0,0.1528]],
    // Economy derived, not hand-picked -- see
    // docs/superpowers/specs/2026-09-22-campaign-economy-ramp-design.md
    // 18 slots: cheap board 1080, fully-upgraded board 5580 (tier-4 cap).
    // startGold  = OVERRIDDEN from the derived 270 (backlog #37). At 270 the
    //              map needed 1.08x to hold; 405 won keeping 33% of lives
    //              (67% with the logistics perk; the 2026-12 spiral keeps 58%). Neighbouring values are
    //              noisy -- 420 loses at 1.03x -- so 405 is a measured point,
    //              not a trend to extrapolate.
    // rewardMult = stays as derived. It was solved at the DERIVED start (270),
    //              where gold ceiling = 55% of the fully-upgraded board, and is
    //              deliberately NOT re-solved for the override: the ramp rule
    //              takes startGold as an input, so re-solving would claw the
    //              added gold back out of kill income. With 405 the ceiling is
    //              now about 58% of the upgraded board.
    startGold: 405,
    startLives: 12,
    overworldArt: 'overworld_8_enemy_homeworld.png',
    rewardMult: 0.39,
    // waveCountdownSec = calibrated so auto-send overlap leaves sim difficulty no harder than send-on-clear (#51).
    waveCountdownSec: 59,
    unlockCost: 0,
    waveCount: 16,
    maxTierAllowed: 4,
    storyKey: 'enemy_homeworld',
    blurb: 'We have breached the enemy homeworld. There is no going back.',
    backgroundImage: 'map_8_enemy_homeworld_v2.png',
    // Colour grade + vignette (roadmap 1.4; art bible §2 biome moods): magenta-green, sickly. Softened: the
    // painted backdrop already carries the mood.
    grade: { tint: [1.01, 1.00, 1.01], contrast: 1.04, saturation: 1.05, brightness: 1.03, vignette: 0.28 },
    pathRenderStyle: 'organic-road',
    roadRenderer: 'painted',
    blockerVocab: [],
    blockerSeed: 4827,
    ambientFx: { family: 'bio-pulse', seed: 4827 },
    towerSlots: [[0.2344,0.2556],[0.3359,0.2528],[0.4375,0.2514],[0.5391,0.2528],[0.6406,0.2569],[0.7344,0.2847],[0.8047,0.4028],[0.8047,0.5417],[0.7656,0.6806],[0.6797,0.7292],[0.5859,0.7347],[0.4922,0.7361],[0.3984,0.7361],[0.3047,0.7306],[0.2266,0.6528],[0.2422,0.5139],[0.375,0.4931],[0.4844,0.4931]],
  },
  {
    id: 9,
    name: 'Last Light',
    background: 0x1a0808,
    pathColor: 0x8a1a1a,
    waypoints: [[0,0.1806],[0.1406,0.2083],[0.2969,0.3472],[0.4688,0.5],[0.625,0.6528],[0.75,0.6944],[0.8516,0.5833],[0.8672,0.4028],[0.7969,0.2361],[0.6875,0.2083],[0.5781,0.3194],[0.4688,0.5],[0.3672,0.6319],[0.3203,0.6944],[0.2344,0.7569],[0.2578,0.875],[0.3906,0.9097],[0.625,0.9028],[0.8125,0.8889],[1,0.8542]],
    // Economy derived, not hand-picked -- see
    // docs/superpowers/specs/2026-09-22-campaign-economy-ramp-design.md
    // 20 slots: cheap board 1200, fully-upgraded board 6200 (tier-4 cap).
    // startGold  = OVERRIDDEN from the derived 300 (backlog #37). At 300 the
    //              map died on wave 1 with 3 of 20 towers under every barracks
    //              strategy (needed 1.36x). Fewer enemies or a higher
    //              rewardMult did not help -- fewer kills means less gold --
    //              but earlier gold did: 690 won keeping 60% of lives, with
    //              or without the +40% logistics perk (70% on the 2026-12 road).
    // rewardMult = stays as derived. It was solved at the DERIVED start (300),
    //              where gold ceiling = 55% of the fully-upgraded board, and is
    //              deliberately NOT re-solved for the override: re-solving
    //              would claw the added gold back (about 0.27, roughly -390
    //              gold of kill income). With 690 the ceiling is now about 62%
    //              of the upgraded board. Lower than the mid maps because this
    //              one carries far more raw kill income; the declining
    //              multiplier was never the defect.
    startGold: 690,
    startLives: 10,
    overworldArt: 'overworld_9_last_light.png',
    rewardMult: 0.31,
    // waveCountdownSec = calibrated so auto-send overlap leaves sim difficulty no harder than send-on-clear (#51).
    waveCountdownSec: 31,
    unlockCost: 0,
    waveCount: 18,
    maxTierAllowed: 4,
    storyKey: 'last_light',
    blurb: 'This is the last light of humanity. Win, or there is nothing left.',
    backgroundImage: 'map_9_last_light_v2.png',
    // Colour grade + vignette (roadmap 1.4; art bible §2 biome moods): red-black, hot highlights. Softened: the
    // painted backdrop already carries the mood.
    grade: { tint: [1.02, 0.99, 0.98], contrast: 1.05, saturation: 1.02, brightness: 1.04, vignette: 0.30 },
    pathRenderStyle: 'scorched-road',
    roadRenderer: 'painted',
    blockerVocab: [],
    blockerSeed: 6391,
    ambientFx: { family: 'embers', seed: 6391 },
    towerSlots: [[0.0805,0.3431],[0.1969,0.4167],[0.2602,0.5069],[0.3328,0.5417],[0.2625,0.1847],[0.3656,0.2583],[0.4406,0.3194],[0.5672,0.1694],[0.6805,0.3833],[0.7531,0.3264],[0.7,0.5444],[0.932,0.3667],[0.932,0.5306],[0.4977,0.6569],[0.9414,0.6778],[0.8484,0.7639],[0.3734,0.7931],[0.5484,0.7653],[0.1555,0.7083],[0.1516,0.8792]],
  },
];
