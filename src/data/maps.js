import { withPilotMap } from './pilotArt.js';

const BASE_MAPS = [
  {
    id: 0,
    name: 'Outpost Sigma',
    background: 0x1a2e1a,
    pathColor: 0x7a6040,
    waypoints: [[0,.403],[.05,.42],[.075,.37],[.095,.412],[.181,.42],[.166,.378],[.196,.328],[.246,.319],[.286,.387],[.286,.437],[.342,.471],[.372,.445],[.452,.513],[.462,.63],[.533,.605],[.558,.546],[.588,.563],[.598,.496],[.653,.487],[.704,.756],[.764,.79],[.854,.782],[.92,.613],[1,.63]],
    startGold: 130,
    startLives: 25,
    overworldArt: 'overworld_0_outpost_sigma.png',
    // 0.35, matching Lunar Gate, is not about the gold -- the trimmed wave
    // table clears this map at 0.30 too. It is about where the calibration
    // SITS: at 0.30 a 5g drop takes the map from 64% of lives kept to 24%,
    // so it balanced one step above a cliff. At 0.35 the 125-140g band is a
    // uniform 64-76% and survives small future changes to rewards or the
    // wave-clear bonus.
    rewardMult: 0.35,
    // waveCountdownSec = calibrated so auto-send overlap leaves sim difficulty no harder than send-on-clear (#51).
    waveCountdownSec: 35,
    unlockCost: 0,
    waveCount: 10,
    maxTierAllowed: 2,
    storyKey: 'outpost_sigma',
    blurb: "Earth's last forward base. Hold the line or lose everything.",
    backgroundImage: 'map_0_outpost_sigma.png',
    // Colour grade + vignette (roadmap 1.4; art bible §2 biome moods): warm, soft, clean — the tutorial should feel safe.
    grade: { tint: [1.04, 1.00, 0.94], contrast: 0.95, saturation: 0.95, brightness: 1.0, vignette: 0.25 },
    // Path renders as the road (terrain-only backdrop pilot) — see specs 2026-06-12-terrain-only-backdrops-road-path.
    pathRenderStyle: 'planet-road',
    // No auto-placed blockers — the painted backdrop already has craters/rock mounds.
    blockerVocab: [],
    blockerSeed: 7341,
    // Painted craters channel the path on their own; no procedural pinch mounds needed.
    blockers: [],
    ambientFx: { family: 'dust', seed: 7341 },
    towerSlots: [
      [0.544, 0.5], [0.89, 0.781], [0.627, 0.544], [0.352, 0.404],
      [0.235, 0.374], [0.273, 0.293], [0.79, 0.841], [0.152, 0.47],
      [0.585, 0.448], [0.856, 0.685],
    ],
  },
  {
    id: 1,
    name: 'Lunar Gate',
    background: 0x1e1e2e,
    pathColor: 0x6a5a5a,
    waypoints: [[0,.396],[.065,.36],[.106,.252],[.186,.324],[.231,.441],[.302,.514],[.382,.351],[.437,.315],[.487,.36],[.618,.333],[.618,.396],[.643,.441],[.759,.468],[.804,.685],[.965,.73],[1,.667]],
    startGold: 130,
    startLives: 20,
    overworldArt: 'overworld_1_lunar_gate.png',
    rewardMult: 0.35,
    // waveCountdownSec = calibrated so auto-send overlap leaves sim difficulty no harder than send-on-clear (#51).
    waveCountdownSec: 41,
    unlockCost: 0,
    waveCount: 10,
    maxTierAllowed: 2,
    storyKey: 'lunar_gate',
    blurb: 'The gateway to the moon is under siege. Defend the transit hub.',
    backgroundImage: 'map_1_lunar_gate.png',
    // Colour grade + vignette (roadmap 1.4; art bible §2 biome moods): cool grey, high-key.
    grade: { tint: [0.95, 1.00, 1.08], contrast: 1.00, saturation: 0.75, brightness: 1.07, vignette: 0.20 },
    pathRenderStyle: 'lunar-road',
    blockerVocab: [],
    blockerSeed: 4291,
    ambientFx: { family: 'dust', seed: 4291 },
    towerSlots: [
      [0.731, 0.515], [0.627, 0.485], [0.244, 0.515], [0.431, 0.263],
      [0.335, 0.367], [0.756, 0.604], [0.519, 0.3], [0.115, 0.322],
      [0.298, 0.567], [0.681, 0.396],
    ],
  },
  {
    id: 2,
    name: 'The Crater',
    background: 0x1e1e1e,
    pathColor: 0x808080,
    waypoints: [[0,.387],[.025,.432],[.045,.378],[.121,.459],[.176,.468],[.176,.541],[.251,.64],[.261,.595],[.296,.595],[.367,.505],[.472,.532],[.523,.64],[.578,.658],[.593,.748],[.643,.802],[.804,.649],[.794,.613],[.814,.595],[.894,.631],[.955,.595],[.975,.631],[1,.613]],
    // Hand-picked, not derived -- and KEPT as an on-ramp decision (#36, G4,
    // 2026-11-19). The best-of-5 sim keeps 90% of lives here, exactly the TOO
    // EASY line, but the on-ramp is meant to be generous and #18 pinned it. The
    // sim cannot fine-tune it anyway: reward 0.36 drops it to 15% and start 150
    // to 40%, so any retune waits on a human playtest (#30). 170/0.40 is the
    // most stable cell the original sweep found (a plateau at 165/170/175g).
    startGold: 170,
    startLives: 20,
    overworldArt: 'overworld_2_the_crater.png',
    rewardMult: 0.40,
    // waveCountdownSec = calibrated so auto-send overlap leaves sim difficulty no harder than send-on-clear (#51).
    waveCountdownSec: 33,
    unlockCost: 0,
    waveCount: 12,
    maxTierAllowed: 3,
    storyKey: 'the_crater',
    blurb: 'A lunar crater makes a natural fortress — or a killing field.',
    backgroundImage: 'map_2_the_crater.png',
    // Colour grade + vignette (roadmap 1.4; art bible §2 biome moods): cool grey, deeper shadows.
    grade: { tint: [0.95, 0.98, 1.05], contrast: 1.12, saturation: 0.85, brightness: 0.96, vignette: 0.35 },
    pathRenderStyle: 'lunar-road',
    blockerVocab: [],
    blockerSeed: 5582,
    ambientFx: { family: 'dust', seed: 5582 },
    towerSlots: [
      [0.823, 0.544], [0.719, 0.67], [0.673, 0.833], [0.202, 0.641],
      [0.252, 0.544], [0.281, 0.648], [0.198, 0.433], [0.577, 0.604],
      [0.873, 0.567], [0.99, 0.678], [0.565, 0.759],
    ],
  },
  {
    id: 3,
    name: 'Orbital Station',
    background: 0x0a1a2a,
    pathColor: 0x4a7a8a,
    waypoints: [[0,.333],[.065,.333],[.206,.514],[.266,.342],[.261,.279],[.296,.297],[.322,.234],[.342,.27],[.377,.234],[.397,.27],[.427,.216],[.437,.333],[.477,.252],[.487,.279],[.528,.225],[.573,.36],[.638,.405],[.658,.378],[.704,.523],[.729,.514],[.779,.586],[.884,.514],[1,.676]],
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
    waveCountdownSec: 30,
    unlockCost: 0,
    waveCount: 12,
    maxTierAllowed: 3,
    storyKey: 'orbital_station',
    blurb: 'Enemy forces have boarded our orbital station. Repel them before they reach the core.',
    backgroundImage: 'map_3_orbital_station.png',
    // Colour grade + vignette (roadmap 1.4; art bible §2 biome moods): teal steel, crisp.
    grade: { tint: [0.90, 1.03, 1.08], contrast: 1.10, saturation: 1.00, brightness: 1.00, vignette: 0.30 },
    pathRenderStyle: 'station-road',
    blockerVocab: [],
    blockerSeed: 9182,
    ambientFx: { family: 'electrical', seed: 9182 },
    towerSlots: [
      [0.165, 0.396], [0.79, 0.522], [0.373, 0.181], [0.419, 0.374],
      [0.081, 0.419], [0.685, 0.359], [0.119, 0.337], [0.194, 0.433],
      [0.327, 0.181], [0.815, 0.619], [0.702, 0.411], [0.127, 0.478],
    ],
  },
  {
    id: 4,
    name: 'Asteroid Belt',
    background: 0x1a1208,
    pathColor: 0x7a5a2a,
    waypoints: [[0,.351],[.06,.396],[.045,.468],[.07,.523],[.106,.459],[.206,.541],[.221,.649],[.286,.73],[.452,.757],[.467,.721],[.578,.685],[.568,.604],[.588,.541],[.638,.477],[.653,.505],[.673,.468],[.724,.468],[.759,.351],[.789,.396],[.849,.369],[.869,.45],[.884,.432],[.93,.514],[.97,.532],[.97,.595],[1,.622]],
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
    waveCountdownSec: 34,
    unlockCost: 0,
    waveCount: 14,
    maxTierAllowed: 4,
    storyKey: 'asteroid_belt',
    blurb: 'Mining platforms in the asteroid belt are now frontline battlefields.',
    backgroundImage: 'map_4_asteroid_belt.png',
    // Colour grade + vignette (roadmap 1.4; art bible §2 biome moods): neutral, dark edges.
    grade: { tint: [1.00, 1.00, 1.02], contrast: 1.05, saturation: 0.90, brightness: 0.97, vignette: 0.45 },
    pathRenderStyle: 'space-lane',
    blockerVocab: [],
    blockerSeed: 6453,
    ambientFx: { family: 'stars', seed: 6453 },
    towerSlots: [
      [0.094, 0.411], [0.64, 0.552], [0.71, 0.404], [0.785, 0.322],
      [0.29, 0.67], [0.481, 0.774], [0.248, 0.619], [0.502, 0.656],
      [0.173, 0.456], [0.41, 0.804], [0.56, 0.522], [0.319, 0.789],
      [0.385, 0.693],
    ],
  },
  {
    id: 5,
    name: "Titan's Reach",
    background: 0x1a0a00,
    pathColor: 0x8a3a1a,
    waypoints: [[0,.252],[.131,.387],[.111,.441],[.121,.477],[.221,.64],[.206,.667],[.226,.739],[.261,.766],[.281,.739],[.317,.757],[.302,.712],[.332,.685],[.347,.613],[.397,.622],[.437,.523],[.467,.577],[.553,.55],[.598,.64],[.698,.622],[.734,.658],[.779,.604],[.769,.559],[.789,.523],[.839,.541],[.884,.477],[.93,.559],[1,.613]],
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
    waveCountdownSec: 27,
    unlockCost: 0,
    waveCount: 14,
    maxTierAllowed: 4,
    storyKey: 'titans_reach',
    blurb: "Titan's surface is hostile. So are its new inhabitants — the Titans have arrived.",
    backgroundImage: 'map_5_titans_reach.png',
    // Colour grade + vignette (roadmap 1.4; art bible §2 biome moods): amber haze.
    grade: { tint: [1.09, 1.00, 0.85], contrast: 0.92, saturation: 1.05, brightness: 1.02, vignette: 0.30 },
    pathRenderStyle: 'planet-road',
    blockerVocab: [],
    blockerSeed: 1709,
    ambientFx: { family: 'dust', seed: 1709 },
    towerSlots: [
      [0.785, 0.47], [0.41, 0.5], [0.506, 0.619], [0.71, 0.574],
      [0.494, 0.515], [0.602, 0.693], [0.169, 0.626], [0.256, 0.819],
      [0.685, 0.678], [0.59, 0.544], [0.177, 0.67], [0.348, 0.73],
      [0.548, 0.619], [0.723, 0.707],
    ],
  },
  {
    id: 6,
    name: 'Deep Space Corridor',
    background: 0x060618,
    pathColor: 0x3a3a7a,
    waypoints: [[0,.333],[.121,.324],[.166,.288],[.191,.387],[.216,.342],[.271,.36],[.307,.324],[.296,.423],[.327,.486],[.312,.622],[.417,.712],[.442,.685],[.457,.739],[.442,.757],[.503,.829],[.553,.766],[.568,.784],[.558,.838],[.593,.811],[.608,.874],[.678,.919],[.749,.919],[.764,.856],[.839,.757],[.834,.721],[.879,.631],[.92,.658],[.945,.568],[1,.604]],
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
    rewardMult: 0.49,
    // waveCountdownSec = calibrated so auto-send overlap leaves sim difficulty no harder than send-on-clear (#51).
    waveCountdownSec: 49,
    unlockCost: 0,
    waveCount: 15,
    maxTierAllowed: 4,
    storyKey: 'deep_space_corridor',
    blurb: 'The corridor leads deep into alien-controlled space. No rescue is coming.',
    backgroundImage: 'map_6_deep_space_corridor.png',
    // Colour grade + vignette (roadmap 1.4; art bible §2 biome moods): blue-violet, cold.
    grade: { tint: [0.94, 0.95, 1.10], contrast: 1.08, saturation: 0.9, brightness: 0.97, vignette: 0.4 },
    pathRenderStyle: 'station-road',
    blockerVocab: [],
    blockerSeed: 8924,
    ambientFx: { family: 'electrical', seed: 8924 },
    towerSlots: [
      [0.031, 0.278], [0.177, 0.433], [0.294, 0.663], [0.06, 0.381],
      [0.252, 0.3], [0.285, 0.596], [0.527, 0.863], [0.644, 0.841],
      [0.981, 0.648], [0.944, 0.515], [0.344, 0.441], [0.394, 0.633],
      [0.185, 0.248], [0.931, 0.707], [0.848, 0.811],
    ],
  },
  {
    id: 7,
    name: 'The Void Frontier',
    background: 0x030308,
    pathColor: 0x2a2a4a,
    waypoints: [[0,.198],[.111,.171],[.161,.279],[.176,.261],[.206,.306],[.246,.225],[.291,.342],[.347,.387],[.392,.36],[.467,.387],[.503,.324],[.533,.351],[.533,.405],[.578,.486],[.613,.468],[.658,.514],[.724,.514],[.739,.568],[.799,.559],[.829,.604],[.824,.667],[.854,.739],[.889,.748],[.94,.631],[1,.595]],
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
    waveCountdownSec: 46,
    unlockCost: 0,
    waveCount: 15,
    maxTierAllowed: 4,
    storyKey: 'the_void_frontier',
    blurb: 'Beyond the frontier, all navigation beacons are dark. We are alone out here.',
    backgroundImage: 'map_7_the_void_frontier.png',
    // Colour grade + vignette (roadmap 1.4; art bible §2 biome moods): near-black, cold — 0.6 vignette crushed the nebula and dimmed edge pads.
    grade: { tint: [0.95, 0.97, 1.04], contrast: 1.08, saturation: 0.95, brightness: 0.97, vignette: 0.45 },
    pathRenderStyle: 'space-lane',
    blockerVocab: [],
    blockerSeed: 3217,
    ambientFx: { family: 'stars', seed: 3217 },
    towerSlots: [
      [0.902, 0.633], [0.915, 0.774], [0.798, 0.626], [0.152, 0.33],
      [0.015, 0.248], [0.348, 0.33], [0.206, 0.359], [0.248, 0.322],
      [0.635, 0.552], [0.823, 0.752], [0.785, 0.507], [0.123, 0.122],
      [0.323, 0.426], [0.206, 0.226], [0.835, 0.544], [0.077, 0.233],
    ],
  },
  {
    id: 8,
    name: 'Enemy Homeworld',
    background: 0x100818,
    pathColor: 0x5a2a6a,
    waypoints: [[0,.279],[.025,.243],[.035,.297],[.065,.279],[.07,.369],[.095,.378],[.111,.315],[.151,.315],[.166,.27],[.271,.18],[.332,.315],[.432,.333],[.457,.387],[.518,.36],[.533,.315],[.588,.459],[.588,.514],[.618,.523],[.638,.595],[.688,.64],[.729,.613],[.769,.649],[.829,.595],[.879,.658],[.935,.622],[1,.64]],
    // Economy derived, not hand-picked -- see
    // docs/superpowers/specs/2026-09-22-campaign-economy-ramp-design.md
    // 18 slots: cheap board 1080, fully-upgraded board 5580 (tier-4 cap).
    // startGold  = OVERRIDDEN from the derived 270 (backlog #37). At 270 the
    //              map needed 1.08x to hold; 405 wins keeping 33% of lives
    //              (67% with the logistics perk). Neighbouring values are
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
    waveCountdownSec: 62,
    unlockCost: 0,
    waveCount: 16,
    maxTierAllowed: 4,
    storyKey: 'enemy_homeworld',
    blurb: 'We have breached the enemy homeworld. There is no going back.',
    backgroundImage: 'map_8_enemy_homeworld.png',
    // Colour grade + vignette (roadmap 1.4; art bible §2 biome moods): magenta-green, sickly.
    grade: { tint: [1.05, 0.97, 1.07], contrast: 1.05, saturation: 1.20, brightness: 0.98, vignette: 0.40 },
    pathRenderStyle: 'organic-road',
    blockerVocab: [],
    blockerSeed: 4827,
    ambientFx: { family: 'bio-pulse', seed: 4827 },
    towerSlots: [
      [0.744, 0.685], [0.844, 0.678], [0.227, 0.159], [0.365, 0.374],
      [0.615, 0.626], [0.602, 0.404], [0.648, 0.663], [0.065, 0.226],
      [0.573, 0.559], [0.527, 0.263], [0.423, 0.278], [0.881, 0.596],
      [0.585, 0.359], [0.052, 0.411], [0.852, 0.559], [0.26, 0.248],
      [0.323, 0.211], [0.744, 0.567],
    ],
  },
  {
    id: 9,
    name: 'Last Light',
    background: 0x1a0808,
    pathColor: 0x8a1a1a,
    waypoints: [[0,.369],[.095,.405],[.146,.477],[.226,.486],[.241,.459],[.266,.514],[.327,.495],[.382,.577],[.533,.532],[.568,.55],[.608,.658],[.688,.64],[.729,.685],[.824,.658],[.874,.505],[.91,.532],[.915,.622],[1,.595]],
    // Economy derived, not hand-picked -- see
    // docs/superpowers/specs/2026-09-22-campaign-economy-ramp-design.md
    // 20 slots: cheap board 1200, fully-upgraded board 6200 (tier-4 cap).
    // startGold  = OVERRIDDEN from the derived 300 (backlog #37). At 300 the
    //              map died on wave 1 with 3 of 20 towers under every barracks
    //              strategy (needed 1.36x). Fewer enemies or a higher
    //              rewardMult did not help -- fewer kills means less gold --
    //              but earlier gold did: 690 wins keeping 60% of lives, with
    //              or without the +40% logistics perk.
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
    waveCountdownSec: 30,
    unlockCost: 0,
    waveCount: 18,
    maxTierAllowed: 4,
    storyKey: 'last_light',
    blurb: 'This is the last light of humanity. Win, or there is nothing left.',
    backgroundImage: 'map_9_last_light.png',
    // Colour grade + vignette (roadmap 1.4; art bible §2 biome moods): red-black, hot highlights.
    grade: { tint: [1.08, 0.96, 0.90], contrast: 1.15, saturation: 1.10, brightness: 0.96, vignette: 0.45 },
    pathRenderStyle: 'scorched-road',
    blockerVocab: [],
    blockerSeed: 6391,
    ambientFx: { family: 'embers', seed: 6391 },
    towerSlots: [
      [0.485, 0.493], [0.281, 0.456], [0.606, 0.559], [0.398, 0.626],
      [0.76, 0.73], [0.94, 0.544], [0.435, 0.507], [0.356, 0.47],
      [0.84, 0.507], [0.59, 0.515], [0.448, 0.611], [0.748, 0.626],
      [0.165, 0.426], [0.294, 0.559], [0.098, 0.352], [0.498, 0.596],
      [0.677, 0.589], [0.99, 0.544], [0.206, 0.537], [0.856, 0.463],
    ],
  },
];

export const MAPS = BASE_MAPS.map(m => withPilotMap(m));
