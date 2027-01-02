import Phaser from 'phaser';
import { TOWER_DEFS, PROJECTILE_HIT_RADIUS, TOWER_SLOW_DURATION, TOWER_TURN_RATE, sellRefund } from '../data/towers.js';
import { MAPS } from '../data/maps.js';
import { MAP_WAVES } from '../data/waves.js';
import { backdropKey, loadBackdrop, preloadBackdrop } from '../systems/mapBackdrop.js';
import { PathManager } from '../systems/PathManager.js';
import { facingDirX, facingTarget, FACING_TURN_PX } from '../systems/facing.js';
import { unitDepth } from '../systems/grounding.js';
import { WaveManager } from '../systems/WaveManager.js';
import { EconomyManager } from '../systems/EconomyManager.js';
import { TowerPlacementManager } from '../systems/TowerPlacementManager.js';
import { Tower } from '../entities/Tower.js';
import { Barracks } from '../entities/Barracks.js';
import { Enemy } from '../entities/Enemy.js';
import { Projectile } from '../entities/Projectile.js';
import { ProjectilePool } from '../systems/ProjectilePool.js';
import { Hero } from '../entities/Hero.js';
import { SaveManager } from '../systems/SaveManager.js';
import { UpgradeManager, startingGold } from '../systems/UpgradeManager.js';
import { StoryManager }    from '../systems/StoryManager.js';
import { StoryDialogOverlay } from '../ui/StoryDialogOverlay.js';
import { DamageNumberOverlay } from '../systems/DamageNumberOverlay.js';
import { CoinFx } from '../systems/CoinFx.js';
import { ShakeController }    from '../systems/ShakeController.js';
import { ParticleSpawner }    from '../systems/ParticleSpawner.js';
import { SOLDIER_MUZZLE, HIT_STOP, CHAIN_BOLT, HERO_STRIKE_FX, ENEMY_STRIKE_FX, DEATH_FX, BOSS_FX } from '../data/fx.js';
import { shotTargets, resolveHit, clusterPoints, isBossType } from '../systems/towerShot.js';
import { compareTargets, pickTarget } from '../systems/targeting.js';
import { tickHealers } from '../systems/healPulse.js';
import { tickBosses, backAlong } from '../systems/bossPhases.js';
import { targetMode, nextTargetMode } from '../data/targeting.js';
import { BUILD_POP, UPGRADE_POP, SELL_FX, SELECTION_RING, PAD_GLOW, RETICLE } from '../data/juice.js';
import { deathClass, isHeavyHit, canHitStop } from '../systems/hitFx.js';
import { applyFireRateMod, clearFireRateMod } from '../systems/fireRateMods.js';
import { placeLeftOf, placeBeside } from '../systems/viewport.js';
import { attachHint } from '../ui/HintPeek.js';
import { HINTS } from '../data/hints.js';
import { WORLD_WIDTH, WORLD_HEIGHT, RAIL_WIDTH } from '../data/layout.js';
import { applyWorldCamera } from '../systems/worldCamera.js';
import { getRenderScale } from '../systems/renderScale.js';
import { createStaticBake } from '../systems/staticLayerBake.js';
import { addText } from '../ui/hiDpiText.js';
import {
  PANEL_EDGE_MARGIN, TAP_TOWER_RADIUS, TAP_SLOT_RADIUS, TAP_PATH_RADIUS, BUILD_SNAP_RADIUS, REPOSITION_SNAP_RADIUS, PEEK_GAP_PX,
} from '../data/input.js';
import { pulseClass } from '../ui/pulse.js';
import { railAnchorRect, mapRectPage } from '../ui/hudLayer.js';
import { WaveBanner } from '../ui/WaveBanner.js';
import { BossBar } from '../ui/BossBar.js';
import { bossWarning, padGlowAlpha } from '../systems/juiceMath.js';
import { PAD_BEACON } from '../data/ambient.js';
import { FONTS } from '../data/theme.js';
import { beaconAlpha, beaconLevel } from '../systems/padBeacon.js';
import { STORY_PANELS, BOSS_LINES, briefKey, victorySequenceId, STORY_SEQUENCES } from '../data/story.js';
import { soldierSource, heroAbilitySource } from '../data/sourceBuilders.js';
import { ENEMY_MELEE_DAMAGE, findBlockingSoldier, heroBlocksEnemy } from '../systems/soldierCombat.js';
import { AreaEffectsManager } from '../systems/AreaEffectsManager.js';
import { describeMatchups } from '../data/weaknessMatrix.js';
import { appendArmourRows } from '../ui/armourRows.js';
import { shortEnemyName } from '../systems/entityDescriptors.js';
import { InspectController } from './InspectController.js';
import { InputController } from './InputController.js';
import { resolveTap, hasMode } from '../systems/tapResolve.js';
import { SentryTurret } from '../entities/SentryTurret.js';
import { renderPath } from '../systems/PathRenderer.js';
import { bakeRoad, evictOtherRoads } from '../systems/RoadRenderer.js';
import { PathEndpoints } from '../systems/PathEndpoints.js';
import { ROAD_DEPTH, GROUND_FX_DEPTH, ROAD_STYLES, roadRendererFor, PAINTED_PAD } from '../data/roads.js';
import { renderPlatforms, renderPadMarkers } from '../systems/PlatformRenderer.js';
import { AmbientBackgroundLayer } from '../systems/AmbientBackgroundLayer.js';
import { computeBlockerPlacements } from '../systems/BlockerPlacement.js';
import { BLOCKER_TYPES } from '../data/blockerTypes.js';
import { previewRange } from '../systems/rangePreview.js';
import { applyDebugBuild } from '../systems/debugCapture.js';
import { gradeMatrix } from '../systems/mapGrade.js';
import {
  VIGNETTE_RADIUS, VIGNETTE_DEPTH, VIGNETTE_MARGIN, VIGNETTE_TEXTURE_SCALE,
} from '../data/gradeSettings.js';
import { fillVignette, vignetteTextureKey } from '../systems/vignette.js';
import { SFX_KEYS } from '../systems/AudioManager.js';
import { BOSS_MUSIC, BOSS_MUSIC_CUE } from '../data/music.js';
import { towerFireSfxKey } from '../systems/sfxKeys.js';
import { WavePreviewPopover } from '../ui/WavePreviewPopover.js';
import { attachLongPress } from '../ui/longPress.js';
import { PEEK_LINGER_MS } from '../data/input.js';
import { RadialMenu, RADIAL_HUB } from '../ui/RadialMenu.js';
import { buildItems, ringItems, ringHub, unlockMapNumber, previewRadius } from '../systems/radialItems.js';
import { describeBranchPreview, describeUpgradeDelta } from '../systems/towerDetail.js';
import { summarizeWave }      from '../systems/wavePreview.js';
import { SettingsOverlay } from '../ui/SettingsOverlay.js';
import { CodexOverlay }       from '../ui/CodexOverlay.js';
import { shouldAutoPause }    from '../systems/shellLifecycle.js';
import { PHONE_PORTRAIT_QUERY } from '../data/mobile.js';
import { buildCatalog, progressFromSave } from '../systems/codexCatalog.js';
import { starsFor }           from '../systems/starRating.js';
import { livesLostFor }       from '../systems/runRecord.js';
import { resultsModel }       from '../systems/resultsModel.js';
import { exitPayload }        from '../systems/missionExit.js';
import { ResultsScreen }      from '../ui/ResultsScreen.js';
import { WaveCountdown, countdownMsFor, shouldStartCountdown } from '../systems/waveCountdown.js';
import { waveButtonView }     from '../systems/waveButtonView.js';
import { WAVE_COUNTDOWN }     from '../data/waveCountdown.js';
import { RALLY_FLAG }         from '../data/soldiers.js';
import { resolveRallyTarget } from '../systems/rallyTarget.js';
import { isMarching, routeDots, stepFlagFade } from '../systems/soldierMarch.js';
import { pennantCorners, growTriangle } from '../systems/pennantGeometry.js';
import { pointAtProgress }    from '../systems/pathGeometry.js';
import { hexToInt }           from '../ui/theme.js';
import { TIER_RING, towerAccent } from '../data/tierLooks.js';
import { ringBreath, ellipseDashes } from '../systems/tierLookMath.js';
import { tierVariant } from '../systems/spriteKeys.js';

// Module level so the per-frame heal pass allocates nothing.
const HEAL_HOOKS = {
  isStunned: e => e.statusEffects.stun.active,
  heal: (e, amount) => e.heal(amount),
};
const PROJ_COLORS        = { archer: 0xcd853f, mage: 0xdd00ff, cannon: 0x888888, ice: 0x00eeff };
const WAVE_CLEAR_BONUS   = 38;
// Radial range preview: the same gold / invalid red as the armed-build ring.
const PREVIEW_OK         = 0xffd700;
const PREVIEW_BAD        = 0x884444;
const BUILD_HUB          = 'Build';
const RALLY_OK           = hexToInt(RALLY_FLAG.ok);
const RALLY_BAD          = hexToInt(RALLY_FLAG.bad);
const RALLY_HALO         = hexToInt(RALLY_FLAG.halo);

// Every pool reduced to one line, so the audit can force the longest caption.
function onlyLine(line) {
  const tiers = { 1: [line], 2: [line], 3: [line] };
  return { victory: tiers, final: tiers, defeat: [line] };
}

// Scripted state for scripts/capture.mjs. Module-level, not a method, so the
// production build drops it along with its only (dead) call site.
// window.__capture.simMs lets the harness wait in game time, which stays
// meaningful when a slow headless browser drops frames.
function applyDebugCapture(scene) {
  const { build, wave, errors } = scene._debug;
  const placed = applyDebugBuild(build, {
    economy: scene.economy,
    placementManager: scene.placementManager,
    scene,
    onPlaced: (tower) => {
      if (tower.type !== 'barracks') return;
      tower.soldierPathProgress = scene.pathMgr.getNearestPathProgress(tower.x, tower.y);
      tower.spawnSoldiers(scene, scene.pathMgr.getPathPoints());
    },
  });
  scene._repaintStaticLayers();
  scene._updateHUD();
  // Captures must not depend on whether a wave sent itself: OFF unless ?autosend=1.
  scene._autoSendOverride = scene._debug.autoSend === true;
  if (wave) {
    scene.waveMgr.currentWave = wave - 1;
    scene._skipStoryBefore(wave);
    scene._startWave();
  }
  if (errors.length) console.warn('[capture] ignored:', errors.join('; '));
  window.__capture = {
    simMs: 0, enemies: 0, errors,
    // Lets the harness assert the backing store (canvas = world * k).
    renderScale: getRenderScale(),
    // Game-time ms left on the countdown (null when none runs): unlike simMs it
    // stops during hit-stop, so auto-send waits key on it.
    countdownMs: null,
    // Live enemies in world coords with their share of the road walked (0..1), so the
    // release-media script can pick the busiest mid-road frame.
    crowd: () => scene.enemies.filter(e => !e.dead)
      .map(e => ({ x: e.x, y: e.y, progress: scene.pathMgr.getNearestPathProgress(e.x, e.y) })),
    // Game-space positions, so the harness can click a tower to open its ring.
    towers: placed.map(t => ({ type: t.type, x: t.x, y: t.y })),
    // Jumps straight to a results screen without playing a level out; overrides
    // force the worst-case chips and line for the layout audit.
    end: (result, overrides = {}) => {
      const { lives, kills, goldEarned, timeMs, line } = overrides;
      if (lives !== undefined) scene.economy.lives = lives;
      if (kills !== undefined) scene.kills = kills;
      if (goldEarned !== undefined) scene.economy.earned = goldEarned;
      if (timeMs !== undefined) scene._runMs = timeMs;
      scene._resultLines = line === undefined ? undefined : onlyLine(line);
      return result === 'victory' ? scene._onVictory() : scene._onDefeat();
    },
  };
}

// One pose feeds both the T4 ring stroke and __capture.looks, so a capture
// reports exactly what is on screen. Keyed on the tier variant, as the sprite
// and expectedTowerLook are, so all three agree on an odd branch. Null below T4.
function tierRingPose(t, fxTime, reducedMotion) {
  const v = tierVariant(t.level, t.branch);
  if (v === 't4a') return { ring: 'solid', ...ringBreath(fxTime, TIER_RING, reducedMotion) };
  if (v === 't4b') return { ring: 'dashed', phase: reducedMotion ? 0 : fxTime / TIER_RING.spin.periodS };
  return null;
}

export default class GameScene extends Phaser.Scene {
  constructor() {
    super('GameScene');
    // Bound once (same JS instance serves every level) so add/removeEventListener
    // see one reference and listeners cannot stack across level entries.
    this._onShellChange = this._onShellChange.bind(this);
  }

  init(data) {
    this.mapId  = data?.mapId  ?? 0;
    this.heroId = data?.heroId ?? 'rael';
    // Only BootScene's capture-hook branch passes this; normal entry clears it.
    this._debug = (import.meta.env.DEV || import.meta.env.MODE === 'capture') ? (data?.debug ?? null) : null;
    // Only RETRY carries it: a retry chain must hand the world map the stars the
    // player walked in with, not the ones an earlier run of the chain saved.
    this._carriedEntryStars = Number.isInteger(data?.entryStars) ? data.entryStars : null;
    // Capture-hook override only; undefined keeps resultsModel's default lines.
    this._resultLines = undefined;
  }

  preload() {
    preloadBackdrop(this, MAPS[this.mapId]);
  }

  create() {
    // `once`, not `on`: the scene's event emitter is owned by Systems and
    // OUTLIVES a shutdown, so create() running again on the next level entry
    // would stack another copy and run shutdown() once per entry.
    this.events.once('shutdown', this.shutdown, this);

    // Phase 8 — Audio & Polish systems
    const am = this.game.registry.get('audio');
    if (am) am.playMusic(this.mapId ?? 0);

    this.damageNumbers    = new DamageNumberOverlay(this);
    this.shakeCtl         = new ShakeController(this);
    this._coinFx          = new CoinFx(this);
    this._waveBanner      = new WaveBanner();
    this._bossBar         = new BossBar();
    this._bossFalling     = false;
    this.particleSpawner  = new ParticleSpawner(this);
    this._enemiesOnPath   = 0;
    this._bossMusicTriggered = false;

    const map = MAPS[this.mapId];

    // Systems
    this.saveMgr     = new SaveManager();
    this.upgradeMgr  = new UpgradeManager(this.saveMgr);
    const mods       = this.upgradeMgr.getModifiers(this.heroId);
    this.killGoldMult = mods.killGoldMult;
    this.rewardMult = map.rewardMult ?? 1;
    this._towerRangeMult = mods.towerRangeMult ?? 1;
    // Mirrors placeTower's charge so the build radial shows the real price.
    this._towerCostMult  = mods.towerCostMult ?? 1;

    this.pathMgr  = new PathManager(map.waypoints, map.towerSlots, WORLD_WIDTH, WORLD_HEIGHT);
    // Garrison included: lives lost are measured from what this run started with.
    this._startLives = map.startLives + mods.startLivesBonus;
    this._entryStars = this._carriedEntryStars ?? this.saveMgr.getStars(this.mapId);
    this._runMs      = 0;
    this._newBest    = null;
    this.economy  = new EconomyManager(
      startingGold(map.startGold, mods.startGoldPct),
      this._startLives,
      this.events,
    );
    this.waveMgr  = new WaveManager(MAP_WAVES[this.mapId] ?? MAP_WAVES[0], this.events);
    this._countdown = new WaveCountdown();
    // null = follow the Settings toggle; a debug level pins it (applyDebugCapture).
    this._autoSendOverride = null;
    // null forces the first render to rewrite every ring class/attr/style: the
    // shutdown clone of #wave-btn carries the last level's.
    this._waveBtnCache = null;
    this.storyMgr = new StoryManager(STORY_PANELS);
    // Wave keys whose banner has been shown; auto-send can start wave N+1 before
    // N clears, so "current wave's panel" alone would drop N's.
    this._storyShown = new Set();
    this._storyDialog = new StoryDialogOverlay({ motion: () => this.game.registry.get('ambientMotion') !== false });
    this._results = new ResultsScreen({ motion: () => this.game.registry.get('ambientMotion') !== false });
    // A level never opens under a stale screen.
    this._results.close();
    this.placementManager = new TowerPlacementManager(
      this.pathMgr.buildZones,
      this.economy,
      (type, scene, opts) => type === 'barracks'
        ? new Barracks(scene, opts)
        : new Tower(scene, opts),
      mods,
    );

    // Hero
    const heroSpawn               = this.pathMgr.path[0];
    this.hero                     = new Hero(
      this,
      {
        x:          heroSpawn.x,
        y:          heroSpawn.y,
        heroId:     this.heroId,
        pathPoints: this.pathMgr.getPathPoints(),
        mapId:      this.mapId,
      },
      mods,
    );
    this.aimMode                  = false;
    this._fxTime                  = 0; // seconds; drives pad glow / ring pulse / reticle spin
    this._heroOverchargeWasActive = false;
    this._heroCooldownAccum       = 0;

    // Entity arrays
    this.enemies     = [];
    this._sentries   = [];
    this._areaEffects = new AreaEffectsManager(this);
    this.projectiles = [];
    this._projectilePool = new ProjectilePool(opts => new Projectile(this, opts));
    this.particles   = [];
    this.bolts       = [];
    this.kills       = 0;
    this.speed       = 1;
    this.over        = false;
    this.won         = false;
    this.selectedType   = null;
    this.selectedTower  = null;   // the tower whose ring is open
    this._buildSlot     = null;   // the pad the build radial is open on

    // Latest pointer world position, used to draw the build-time range ring.
    this._buildCursorX  = 0;
    this._buildCursorY  = 0;

    // Reposition mode state
    this.repositionMode        = false;
    this.repositioningBarracks = null;
    // Rally mode state (the barracks whose squad the next road tap sends)
    this.rallyMode             = false;
    this.rallyBarracks         = null;

    // The map renders between the HUD rails; scroll stays 0, so world coords are
    // unchanged and only the viewport moves. The background colour (solid
    // fallback if the bitmap PNG isn't present) fills that viewport only.
    applyWorldCamera(this.cameras.main, { x: RAIL_WIDTH, y: 0, width: WORLD_WIDTH, height: WORLD_HEIGHT }, getRenderScale());
    this.cameras.main.setBackgroundColor(map.background);

    this._openBackdrop(map);

    // Static layers (depth 10) — blockers → platforms → path. Painted once, into
    // an off-display-list surface that is baked to a texture (see staticLayerBake).
    this._staticBake = createStaticBake(this, { width: WORLD_WIDTH, height: WORLD_HEIGHT, resolution: getRenderScale(), depth: 10 });
    this._staticLayers = this._staticBake.surface;
    this._renderStaticLayers(map);

    // Ambient motion: far layer depth 5 under the road; near layer depth 8.5
    // above it, faint — both below pads/units so gameplay stays readable.
    this._ambient = map.ambientFx ? new AmbientBackgroundLayer(this, map.ambientFx) : null;

    // Per-frame graphics (depth 30) — cleared + redrawn every frame; sits on
    // top of the static layer so hover indicators stay visible.
    this.gfx = this.add.graphics().setDepth(30);
    // Radial range preview, just above gfx. Redrawn on change rather than
    // per frame, so it still updates while the scene is paused.
    this._previewGfx = this.add.graphics().setDepth(31);

    // Idle pad glow lives under the unit band: on gfx it would tint towers and
    // units standing on or near a pad.
    this._padGlow = this.add.graphics().setDepth(PAD_GLOW.depth);
    // T4 rings sit on the ground between pad glow and the rally route. Inside a
    // Y-sorted tower container they would paint over a unit standing behind it.
    this._tierRingGfx = this.add.graphics().setDepth(TIER_RING.depth);
    // Rally visuals sit above the pads and below the unit band, so soldiers walk
    // over their own route. The overlay (range ring + ghost) is created second so
    // it draws over a route at the same depth.
    this._rallyRouteGfx   = this.add.graphics().setDepth(RALLY_FLAG.depth);
    this._rallyOverlayGfx = this.add.graphics().setDepth(RALLY_FLAG.depth);

    this._setupRoad(map);

    this.inspector = new InspectController(this);
    // Taps resolve on release through _onTap; long-press peeks (touch).
    this._inputCtl = new InputController(this);

    // Scene events from systems. Wired as a pair with _unwireSceneEvents so
    // registration and removal cannot drift apart — see the comment there.
    this._wireSceneEvents();

    this._userPaused = false;
    // Start at the cooldown so the first heavy hit of a level can stop.
    this._hitStopTimer = 0;
    this._sinceHitStop = HIT_STOP.cooldown;

    // Show DOM UI
    document.getElementById('hud-layer').style.display = 'block';
    document.getElementById('game-msg').style.display  = 'none';
    // Clear .disabled left over from a previous game-over (shutdown clones the
    // node but cloneNode preserves classes — without this, a second play in
    // the same tab opens with Exit + Pause permanently dead).
    document.getElementById('exit-btn').classList.remove('disabled');
    this._resetHudPulses();
    this._resetPauseButton();

    // Wire DOM buttons (use once-registered named functions; shutdown() cleans up via clone)
    this._bindDOMEvents();
    this._createRadial();
    this._syncCancelButton();
    this._wavePreview = new WavePreviewPopover();
    this._updateHUD();
    this._updateWaveButton();

    // Launch UIScene now that GameScene state is ready. UIScene.create reads
    // the active GameScene's hero.def + economy on first paint.
    if (!this.scene.isActive('UIScene')) this.scene.launch('UIScene');

    // Initialise HUD portrait/colors/ability icons for the active hero
    this.game.events.emit('hero:hud-init', { heroId: this.heroId, def: this.hero.def });

    // Unlock abilities for the hero's starting level (200ms gives HUD time to process hud-init)
    this.time.delayedCall(200, () => {
      this.game.events.emit('hero:level-up', { level: this.hero.level });
    });

    // Wire ability dispatch
    this.game.events.on('ui:ability', this._onAbility, this);
    this.game.events.on('ui:pause-toggle', this._onPauseToggle, this);
    this.game.events.on('ui:cancel', this._onUiCancel, this);

    // Pre-battle briefing (once per map). Combat hasn't started; the wave button waits.
    const briefId = briefKey(map.storyKey);
    if (!this._debug && STORY_SEQUENCES[briefId] && !this.saveMgr.hasSeenBeat(briefId)) {
      this._storyDialog.play(briefId, () => this.saveMgr.markBeatSeen(briefId));
    }

    if (import.meta.env.DEV || import.meta.env.MODE === 'capture') window.__game = this;
    if ((import.meta.env.DEV || import.meta.env.MODE === 'capture') && this._debug) applyDebugCapture(this);
  }

  // Normally loaded in preload(). When that gave up or failed, the level is already
  // playable on the solid colour and the picture joins it if it arrives.
  _openBackdrop(map) {
    const key = backdropKey(map);
    if (this.textures.exists(key)) { this._showBackdrop(map); return; }
    this._applyGrade(map, null);
    this.load.once(`filecomplete-image-${key}`, () => this._showBackdrop(map));
    loadBackdrop(this, map);
    this.load.start();
  }

  _showBackdrop(map) {
    // Below 0: a picture that lands late is added last, and must not cover what
    // is already on screen at the default depth.
    const backdrop = this.add.image(WORLD_WIDTH / 2, WORLD_HEIGHT / 2, backdropKey(map))
      .setDisplaySize(WORLD_WIDTH, WORLD_HEIGHT).setDepth(-1);
    this._applyGrade(map, backdrop);
  }

  // Per-map mood (roadmap 1.4). The colour grade goes on the backdrop only, so
  // units keep their normalized art; the vignette covers the whole world. preFX
  // is null under Canvas, which is the guard against a toggle forcing it on there.
  _applyGrade(map, backdrop) {
    this._vignette = null;
    if (!this.game.registry.get('mapGrade') || !map.grade || !backdrop?.preFX) return;
    backdrop.preFX.addColorMatrix().set(gradeMatrix(map.grade));
    if (map.grade.vignette > 0) this._addVignette(map.grade.vignette);
  }

  // A camera postFX vignette would span the rails too, skewing its falloff, so
  // the same shader maths is baked in map UV into a texture over the world.
  // Textures survive shutdown, so a replay reuses the bake.
  _addVignette(strength) {
    const color = this.game.config.backgroundColor.color;
    const key = vignetteTextureKey(VIGNETTE_RADIUS, strength, color);
    const fullW = WORLD_WIDTH + 2 * VIGNETTE_MARGIN;
    const fullH = WORLD_HEIGHT + 2 * VIGNETTE_MARGIN;
    if (!this.textures.exists(key)) {
      const w = Math.round(fullW * VIGNETTE_TEXTURE_SCALE);
      const h = Math.round(fullH * VIGNETTE_TEXTURE_SCALE);
      const tex = this.textures.createCanvas(key, w, h);
      const ctx = tex.getContext();
      const img = ctx.createImageData(w, h);
      fillVignette(img.data, w, h, {
        radius: VIGNETTE_RADIUS, strength, color,
        u0: -VIGNETTE_MARGIN / WORLD_WIDTH, u1: 1 + VIGNETTE_MARGIN / WORLD_WIDTH,
        v0: -VIGNETTE_MARGIN / WORLD_HEIGHT, v1: 1 + VIGNETTE_MARGIN / WORLD_HEIGHT,
      });
      ctx.putImageData(img, 0, 0);
      tex.refresh();
    }
    this._vignette = this.add.image(WORLD_WIDTH / 2, WORLD_HEIGHT / 2, key)
      .setDisplaySize(fullW, fullH).setDepth(VIGNETTE_DEPTH);
  }

  _bindDOMEvents() {
    // GameScene owns every .tower-btn listener: its shutdown clones these
    // nodes, so a listener bound by a longer-lived scene would not survive
    // into the next level.
    this._longPressDetachers = [];
    document.querySelectorAll('.tower-btn').forEach(btn => {
      btn.addEventListener('click', () => this._selectTowerType(btn.dataset.type, btn));
      // Hover is a mouse affordance. Touch synthesises mouseenter on every tap,
      // which flashed the tooltip over the tap that arms a build; touch peeks
      // via long-press instead.
      // A radial peek's pending linger would otherwise hide this tooltip.
      btn.addEventListener('pointerenter', (e) => {
        if (e.pointerType !== 'mouse') return;
        this._clearTooltipLinger();
        this._showTowerTooltip(btn);
      });
      btn.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') this._hideTowerTooltip(); });
      this._longPressDetachers.push(attachLongPress(btn, {
        onLongPress: () => { this._clearTooltipLinger(); this._showTowerTooltip(btn); },
        onEnd: () => {
          this._clearTooltipLinger();
          this._tooltipLinger = setTimeout(() => this._hideTowerTooltip(), PEEK_LINGER_MS);
        },
      }));
    });
    document.getElementById('wave-btn').addEventListener('click',          () => this._startWave());
    document.getElementById('speed-btn').addEventListener('click',         () => this._toggleSpeed());
    // Shutdown's clone keeps the old label, but this.speed resets each level.
    this._renderSpeedButton();
    // The scene instance is reused across levels, so the double-click guard resets per create.
    this._leftToMap = false;
    document.getElementById('msg-btn').addEventListener('click', () => this._returnToMap());
    document.getElementById('exit-btn').addEventListener('click', () => this._showConfirmExit());
    document.getElementById('msg-cancel-btn').addEventListener('click', () => {
      document.getElementById('game-msg').style.display = 'none';
      if (!this._userPaused) this.scene.resume();
    });
    document.getElementById('pause-btn').addEventListener('click', () => this._onPauseToggle());
    document.getElementById('open-codex')?.addEventListener('click', () => this._openCodex());
    document.getElementById('open-settings-level')?.addEventListener('click', () => this._openSettings());
    this._hintDetachers = [
      attachHint(document.getElementById('pause-btn'), () => HINTS.pause),
      attachHint(document.getElementById('open-codex'), () => HINTS.codex),
    ];
    this._bindCancelButton();
    this._wireShellListeners();
  }

  // Phaser's own pauseOnBlur halts the loop while hidden but RESUMES it on return,
  // dropping the player back mid-wave. Setting _userPaused keeps the PAUSED overlay
  // up until they choose to resume. Removed in shutdown().
  _wireShellListeners() {
    document.addEventListener('visibilitychange', this._onShellChange);
    this._portraitMql = window.matchMedia?.(PHONE_PORTRAIT_QUERY);
    this._portraitMql?.addEventListener?.('change', this._onShellChange);
    // A level entered in portrait pauses immediately. Run the initial check once the
    // scene is RUNNING ('create' fires right after) so the pause acts on a live scene;
    // `once` is consumed on fire so it cannot stack across level entries.
    this.events.once('create', this._onShellChange);
  }

  _onShellChange() {
    const pause = shouldAutoPause({
      hidden: document.hidden,
      phonePortrait: !!this._portraitMql?.matches,
      inLevel: true,
      userPaused: this._userPaused,
      over: this.over || this.won,
    });
    if (pause) this._onPauseToggle();
  }

  // Tells the world map what happened so it can animate a first-clear win.
  _returnToMap(opts = {}) {
    if (this._leftToMap) return;
    this._leftToMap = true;
    const from = exitPayload({
      mapId: this.mapId,
      result: this.won ? 'victory' : this.over ? 'defeat' : 'abandon',
      entryStars: this._entryStars,
      savedStars: this.saveMgr.getStars(this.mapId),
      runStars: this._runStars,
      next: !!opts.next,
    });
    this.scene.start('MapSelectScene', { from });
  }

  // restart() emits the same shutdown as leaving to the map, so every listener
  // is unwired once. debug is deliberately not carried: a retry is a normal run.
  _retry() {
    if (this._leftToMap) return;
    this._leftToMap = true;
    this.scene.restart({ mapId: this.mapId, heroId: this.heroId, entryStars: this._entryStars });
  }

  _showConfirmExit() {
    if (this.over || this.won) return;
    // The paused scene drops canvas taps, but the DOM radial would stay live under the dialog.
    this._closeRadial();
    // The inspector cards stack above the dialog and would cover the question and its answers.
    this.inspector?.dismiss();
    this.inspector?.hidePeek();
    // Phaser warns on a second pause.
    if (!this.scene.isPaused()) this.scene.pause();
    document.getElementById('msg-title').textContent        = 'Abandon level?';
    document.getElementById('msg-body').textContent         = 'Progress on this level will be lost.';
    document.getElementById('msg-btn').textContent          = 'Abandon Level';
    document.getElementById('msg-cancel-btn').style.display = 'inline-block';
    document.getElementById('game-msg').style.display       = 'block';
  }

  _onPauseToggle() {
    if (this.over || this.won) return;
    this._userPaused = !this._userPaused;
    const btn     = document.getElementById('pause-btn');
    const overlay = document.getElementById('paused-overlay');
    if (this._userPaused) {
      // Codex / exit-confirm may already have paused the scene; Phaser warns on a
      // second pause, which the capture harness counts as a problem.
      if (!this.scene.isPaused()) this.scene.pause();
      overlay.classList.add('shown');
      btn.textContent = '▶ Resume';
      btn.classList.add('paused');
    } else {
      // "Abandon level?" holds its own pause; its Cancel button resumes.
      if (document.getElementById('game-msg').style.display !== 'block') this.scene.resume();
      overlay.classList.remove('shown');
      btn.textContent = '⏸ Pause';
      btn.classList.remove('paused');
    }
  }

  // Reading a stat block should not cost lives. Remembers whether the level was
  // running: the codex can be opened under "Abandon level?", which has already
  // paused the scene.
  _openCodex() {
    if (this.over || this.won || this._codexOverlay?.isOpen) return;
    this._closeRadial();
    // The inspector cards stack above the panel and would take its Escape.
    this.inspector?.dismiss();
    this.inspector?.hidePeek();
    const wasRunning = !this.scene.isPaused();
    if (wasRunning) this.scene.pause();
    this._codexOverlay ??= new CodexOverlay();
    this._codexOverlay.open(buildCatalog(progressFromSave(this.game.registry.get('save'))), {
      inLevel: true,
      // Auto-pause can set _userPaused while the panel is up.
      onClose: () => { if (wasRunning && !this._userPaused) this.scene.resume(); },
    });
  }

  // Same pause handshake as the codex.
  _openSettings() {
    if (this.over || this.won || this._settingsOverlay?.isOpen) return;
    const am = this.game.registry.get('audio');
    if (!am) return;
    this._closeRadial();
    // The inspector cards stack above the panel and would take its Escape.
    this.inspector?.dismiss();
    this.inspector?.hidePeek();
    const wasRunning = !this.scene.isPaused();
    if (wasRunning) this.scene.pause();
    this._settingsOverlay ??= new SettingsOverlay(am, this.game);
    this._settingsOverlay.open({
      inLevel: true,
      // Auto-pause can set _userPaused while the panel is up.
      onClose: () => { if (wasRunning && !this._userPaused) this.scene.resume(); },
    });
  }

  // shutdown() strips DOM listeners by cloning the node, and cloneNode keeps
  // classes AND text. Without this, a player who paused, exited, and started a
  // new level would open it with the button reading "▶ Resume" in its paused
  // styling while the game ran. Same trap the .disabled reset guards against.
  _resetPauseButton() {
    const btn = document.getElementById('pause-btn');
    if (!btn) return;
    btn.classList.remove('paused', 'disabled');
    btn.textContent = '⏸ Pause';
  }

  // Scene-level listeners, wired and unwired as a matched pair.
  //
  // `this.events` belongs to the scene's Systems and is NOT cleared on
  // shutdown — Phaser's Systems.shutdown() removes only its own TRANSITION_*
  // listeners. So anything registered here outlives the scene and is still
  // attached when create() runs again on the next level entry.
  //
  // That is not cosmetic. WaveManager emits `enemy:spawn` once per queued
  // enemy, so a duplicated listener spawns a duplicate enemy: map 0 wave 1 is
  // six drones, and a second playthrough in the same tab fielded twelve. The
  // more a player retried a map they were stuck on, the harder it got.
  //
  // Keep these two lists identical. `off` matches on handler + context, which
  // is why the hero relay is a named method rather than the inline arrow it
  // used to be — an anonymous function cannot be removed by reference.
  _wireSceneEvents() {
    this.events.on('enemy:spawn',    this._spawnEnemy,     this);
    this.events.on('economy:update', this._updateHUD,      this);
    this.events.on('game:defeat',    this._onDefeat,       this);
    this.events.on('hero:level-up',  this._onHeroLevelUp,  this);
    this.events.on('damage-dealt',   this._onDamageDealt,  this);
    this.events.on('wave:start',     this._onWaveStart,    this);
  }

  _unwireSceneEvents() {
    this.events.off('enemy:spawn',    this._spawnEnemy,     this);
    this.events.off('economy:update', this._updateHUD,      this);
    this.events.off('game:defeat',    this._onDefeat,       this);
    this.events.off('hero:level-up',  this._onHeroLevelUp,  this);
    this.events.off('damage-dealt',   this._onDamageDealt,  this);
    this.events.off('wave:start',     this._onWaveStart,    this);
  }

  _onWaveStart({ waveNum }) {
    this._waveBanner?.show({
      waveNum,
      waveCount: this.waveMgr.waves.length,
      bossType: bossWarning(this.waveMgr.waves[waveNum - 1]),
    });
  }

  // Hit-stop: a few tens of ms where the whole simulation freezes so a big hit
  // lands with weight. Rate-limited, and never while paused/over/reduced-motion.
  _tryHitStop() {
    if (this.over || this.won) return;
    const reducedMotion = this.game.registry.get('ambientMotion') === false;
    if (!canHitStop(this._sinceHitStop, this._userPaused, reducedMotion)) return;
    this._hitStopTimer = HIT_STOP.duration;
    this._sinceHitStop = 0;
    // Clock-driven timers (hero buff reverts, delayed death steps) must freeze
    // with the rest of the simulation or they drift against it.
    this.time.paused = true;
    this._syncAnimSpeed();
  }

  // Sprite animations run at game speed, so a swing still lands on its damage at 2x
  // and holds its pose through a hit-stop. The manager is shared by every scene.
  _syncAnimSpeed(speed = this._hitStopTimer > 0 ? 0 : this.speed) {
    if (this.anims) this.anims.globalTimeScale = speed;
  }

  // Every exit path (stop elapsed, game over, shutdown) goes through here so
  // the scene Clock is never left paused.
  _endHitStop() {
    this._hitStopTimer = 0;
    if (this.time) this.time.paused = false;
    this._syncAnimSpeed();
  }

  // `target.def` guards against payloads without an enemy target; every enemy
  // damage source (towers, hero, soldiers, statuses) emits via Enemy.takeDamage.
  _onDamageDealt({ target, amount }) {
    if (!target?.def) return;
    if (isHeavyHit(amount, target.maxHp, target.dead, target.def.type)) this._tryHitStop();
  }

  // Relay hero scene events to the game bus for UIScene.
  _onHeroLevelUp({ level }) {
    this.game.events.emit('hero:level-up', { level });
  }

  shutdown() {
    // Leaving mid-aim/build would strand the crosshair cursor and ability
    // outline: hero:aim-cancel only fires through _cancelMode.
    this._onUiCancel();
    document.removeEventListener('visibilitychange', this._onShellChange);
    this._portraitMql?.removeEventListener?.('change', this._onShellChange);
    this._portraitMql = null;
    this._unwireSceneEvents();
    this._endHitStop();
    this._syncAnimSpeed(1);
    this._wavePreview?.destroy();
    this._wavePreview = null;
    this._codexOverlay?.close({ notify: false });
    this._codexOverlay = null;
    this._settingsOverlay?.close({ notify: false });
    this._settingsOverlay = null;
    this._storyDialog?.close();
    this._results?.close();
    this._inputCtl?.destroy();
    this._inputCtl = null;
    this.inspector?.destroy();
    // Removes every listener the radial added and restores its markup; the
    // _onUiCancel above has already closed it.
    this.radial?.destroy();
    this.radial = null;
    this._previewGfx?.destroy();
    this._previewGfx = null;
    this._clearTooltipLinger();
    // Cancelling the linger above would otherwise strand a peeked tooltip open.
    this._hideTowerTooltip();
    this._longPressDetachers?.forEach(detach => detach());
    this._longPressDetachers = [];
    // Before the clone below replaces the anchors, so detach hides a shown hint.
    this._hintDetachers?.forEach(detach => detach());
    this._hintDetachers = [];
    if (import.meta.env.DEV || import.meta.env.MODE === 'capture') window.__game = null;
    this.game.events.off('ui:ability', this._onAbility, this);
    this.game.events.off('ui:pause-toggle', this._onPauseToggle, this);
    this.game.events.off('ui:cancel', this._onUiCancel, this);
    // #story-banner sits outside #hud-layer, so hiding the HUD leaves a held banner
    // up over the world map (or the retried level); hiding it also clears its dismiss.
    this.storyMgr?.hideBanner();
    // Also outside #hud-layer: a boss pulse or the life-loss frame (both z 7) or a
    // toast (z 30) would play on over MapSelect or the retried level. A toast's
    // pending timer then removes a detached node, which is harmless.
    this._waveBanner?.hide();
    this._bossBar?.hide();
    document.getElementById('game')?.classList.remove('life-lost-frame');
    document.querySelectorAll('#game .game-toast').forEach(el => el.remove());
    // Remove all DOM listeners without tracking refs: clone replaces the node
    ['wave-btn','speed-btn','pause-btn','msg-btn','msg-cancel-btn','exit-btn','story-dismiss','open-codex','open-settings-level','cancel-btn'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.replaceWith(el.cloneNode(true));
    });
    // The clone keeps [hidden] as it was; a mode left armed at exit would
    // otherwise greet the next level with a stale Cancel.
    const cancelBtn = document.getElementById('cancel-btn');
    if (cancelBtn) cancelBtn.hidden = true;
    document.querySelectorAll('.tower-btn').forEach(btn => btn.replaceWith(btn.cloneNode(true)));
    document.getElementById('hud-layer').style.display    = 'none';
    document.getElementById('game-msg').style.display     = 'none';
    document.getElementById('paused-overlay').classList.remove('shown');
    const am = this.game.registry.get('audio');
    if (am) am.stopMusic(500);
    if (this.damageNumbers) this.damageNumbers.destroy();
    this._coinFx?.destroy();
    this._coinFx = null;
    this._padGlow?.destroy();
    this._padGlow = null;
    this._tierRingGfx?.destroy();
    this._tierRingGfx = null;
    this._rallyRouteGfx?.destroy();
    this._rallyRouteGfx = null;
    this._rallyOverlayGfx?.destroy();
    this._rallyOverlayGfx = null;
    this._waveBanner = null;
    this._bossBar = null;
    if (this.shakeCtl)      this.shakeCtl.destroy();
    for (const s of this._sentries) s.destroy();
    this._sentries = [];
    if (this._areaEffects) this._areaEffects.destroyAll();
    this._projectilePool?.destroyAll();
    this._projectilePool = null;
    this.particleSpawner?.destroy();
    this._staticBake?.destroy();
    this._staticBake = null;
    this._staticLayers = null;
    this._ambient?.destroy();
    this._ambient = null;
    this._teardownRoad();
  }

  // ─── Update loop ───────────────────────────────────────────────────────────

  update(time, delta) {
    // Before the game-over return so a capture of a lost level still finishes.
    if ((import.meta.env.DEV || import.meta.env.MODE === 'capture') && this._debug) {
      window.__capture.simMs += delta * this.speed;
      window.__capture.enemies = this.enemies.filter(e => !e.dead).length;
      window.__capture.countdownMs = this._countdown.running ? this._countdown.remainingMs : null;
      window.__capture.rally = this.placementManager.getTowers().filter(t => t.type === 'barracks').map(b => ({
        target:   b.soldierPathProgress,
        marching: b.soldiers.some(s => isMarching(s, b.soldierPathProgress)),
        soldiers: b.soldiers.map(s => ({ progress: s.pathProgress, dead: s.dead })),
      }));
      window.__capture.looks = this._lookCapture();
    }
    // Real delta and ahead of every early return: coins already in flight should
    // land (and the HUD pulse fire) through hit-stop and game over, not freeze.
    this._coinFx?.update(delta / 1000);
    if (this.over || this.won) {
      if (this._hitStopTimer > 0) this._endHitStop();
      return;
    }
    // Real delta, not speed-scaled: the freeze is a feel effect, not game time.
    if (this._hitStopTimer > 0) {
      this._hitStopTimer -= delta / 1000;
      if (this._hitStopTimer <= 0) this._endHitStop();
      return;
    }
    this._sinceHitStop += delta / 1000;
    this._fxTime += delta / 1000;
    const dt    = (delta / 1000) * this.speed;
    const dtMs  = delta * this.speed;
    // currentWave turns 1 at Send Wave 1, so the clock starts there.
    if (this.waveMgr.currentWave > 0) this._runMs += dtMs;
    this._ambient?.update(dtMs);
    // Real dt (not speed-scaled): portal/beacon pulsing is decoration, not game time.
    this._endpoints?.update(delta / 1000);

    this.waveMgr.update(dtMs);
    this._updateEnemies(dt);
    // A last leak ends the game inside _updateEnemies, and the check above ran
    // before it: nothing below may pay, level the hero or tick the countdown behind
    // the results. Still draw, so the modes _onDefeat cancelled are drawn cleared.
    if (this.over) { this._drawFrame(dtMs); return; }
    // After the dead are swept, so nothing is revived; before the towers, so
    // they aim at the HP the player sees.
    // The ring needs this scene; built once so the frame allocates nothing.
    this._healHooks ??= {
      ...HEAL_HOOKS,
      onPulse: h => this.particleSpawner?.spawnHealRing(h.x, h.y, h.def.heal.radius),
    };
    tickHealers(this.enemies, dt, this._healHooks);
    this._bossHooks ??= {
      isStunned: HEAL_HOOKS.isStunned,
      spawn: (boss, def, back) => this._spawnEnemy({
        def, scaleFactor: boss.maxHp / boss.def.hp, at: backAlong(this.pathMgr.path, boss, back),
      }),
      onPhase: (boss, phase) => this._onBossPhase(boss, phase),
      onHatch: boss => {
        boss.hatch();
        this.particleSpawner?.spawnSteps(BOSS_FX.hatch, boss.x, boss.y, boss.def.color, this.speed);
      },
    };
    tickBosses(this.enemies, dt, this._bossHooks);
    this._updateTowers(dt);
    this._updateProjectiles(dt);
    this._updateSoldiers(dt);
    this._updateHero(dt);
    this._updateSentries(dt);
    this._areaEffects.update(dt, this.enemies);
    this._updateParticles(dt);
    this._checkWaveComplete();
    // A rally barracks that left the board (E36) ends the mode now, not on the next tap.
    if (this.rallyMode && !this.placementManager.getTowers().includes(this.rallyBarracks)) this._cancelMode();
    // After the clear check, so a clear bonus lands first and a banner it shows
    // holds the countdown before a zero this frame can send.
    this._updateCountdown(dtMs);
    this.inspector?.refresh();

    this._drawFrame(dtMs);
  }

  _drawFrame(dtMs) {
    this.gfx.clear();
    this._drawPath();
    this._drawZones();
    this._drawSelectionRing();
    this._drawReticle();
    this._drawParticles();
    this._drawRallyOverlay();
    this._drawRallyRoutes(dtMs);
    this._updateTowerLooks();
    this._drawTierRings();
    this._bossBar?.update();
  }

  // ─── Wave ──────────────────────────────────────────────────────────────────

  // Same path for a press and an auto-send. The spawning guard is what stops a
  // click landing just after an auto-send from sending a second wave.
  _startWave({ auto = false } = {}) {
    const wm = this.waveMgr;
    if (wm.done || (wm.active && wm.hasQueuedEnemies)) return;
    const cd = this._countdown;
    if (!auto) {
      const bonus = this._countdownBonus();
      if (bonus > 0) {
        this.economy.earn(bonus);
        this._toast(`+${bonus}g`);
      }
    }
    // Held means the banner is up; its text is about the wave that just cleared,
    // and left up it would hold the next countdown too (spec S1).
    if (cd.held) {
      cd.resume();
      this.storyMgr.hideBanner();
    }
    cd.cancel();

    const am = this.game.registry.get('audio');
    if (am) am.playSfx('wave-start');
    this.waveMgr.startWave();
    this._updateHUD();
    this._wavePreview?.hide();
    this._updateWaveButton();
  }

  _spawnEnemy({ def, scaleFactor, at = this.pathMgr.path[0] }) {
    const enemy = new Enemy(this, { def, scaleFactor, startX: at.x, startY: at.y });
    enemy.waypointIndex = at.waypointIndex ?? 0; // a brood hatches part-way along
    this.enemies.push(enemy);
    if (def.boss) this._bossBar?.show(enemy);

    this._enemiesOnPath++;
    if (this._enemiesOnPath === 1) {
      const am = this.game.registry.get('audio');
      if (am) am.setCombatActive(true);
    }

    const bossTheme = BOSS_MUSIC[this.mapId];
    if (!this._bossMusicTriggered && def.type === BOSS_MUSIC_CUE[this.mapId] && bossTheme) {
      const am = this.game.registry.get('audio');
      if (am) am.playMusic(bossTheme);
      this._bossMusicTriggered = true;
    }
  }

  _onBossPhase(boss, phase) {
    boss.enterPhase(phase);
    this.particleSpawner?.spawnSteps(boss.hold > 0 ? BOSS_FX.shatter : BOSS_FX.enrage, boss.x, boss.y, boss.def.color, this.speed);
    this.events.emit('boss-phase', { bossType: boss.def.type });
    this._bossBar?.say(BOSS_LINES[boss.def.type]?.[phase]);
  }

  // Frame order: start (no tick that frame), else tick; auto-send; render.
  _updateCountdown(dtMs) {
    const cd = this._countdown;
    const wm = this.waveMgr;
    if (shouldStartCountdown({
      spawnsDone: !wm.hasQueuedEnemies, done: wm.done, currentWave: wm.currentWave, startedFor: cd.startedFor,
    })) {
      // A banner the clear check showed this same frame has already asked to hold.
      const held = cd.held;
      cd.start(countdownMsFor(MAPS[this.mapId]), wm.currentWave);
      if (held) cd.hold();
    } else {
      cd.tick(dtMs);
    }
    // Defence in depth: update() returns after a defeat in _updateEnemies.
    if (cd.shouldAutoSend(this._autoSendOn()) && !this.over && !this.won) this._startWave({ auto: true });
    this._renderWaveButton();
  }

  // Read live so a Settings change applies on the next frame (E9).
  _autoSendOn() {
    return this._autoSendOverride ?? (this.game.registry.get('autoSend') !== false);
  }

  _countdownBonus() {
    return this._countdown.bonus({ goldPerSecond: WAVE_COUNTDOWN.goldPerSecond, rewardMult: this.rewardMult });
  }

  _checkWaveComplete() {
    // A lost or won level pays no clear bonus and shows no story beat (defence in
    // depth for defeat: update() returns after a defeat in _updateEnemies).
    if (this.over || this.won) return;
    if (!this.waveMgr.active) return;
    if (this.waveMgr.hasQueuedEnemies || this.enemies.length > 0) return;
    if (this._bossFalling) return; // the last thing the player sees is her falling
    this.waveMgr.active = false;
    this.economy.earn(Math.round(WAVE_CLEAR_BONUS * this.rewardMult));
    if (this.waveMgr.done) {
      this._onVictory();
    } else {
      const map   = MAPS[this.mapId];
      const due = this.storyMgr.getDuePanels(map.storyKey, this.waveMgr.currentWave, this._storyShown);
      if (due.length) {
        this._countdown.hold();
        this._showDueBanners(due);
      } else {
        this._updateWaveButton();
      }
    }
  }

  // Oldest first, each dismiss revealing the next. A send mid-sequence hides the
  // banner without calling the dismiss, so the unshown rest stays due for the next clear.
  _showDueBanners(due, i = 0) {
    const { wave, panel } = due[i];
    this._storyShown.add(wave);
    this.storyMgr.showBanner(panel, () => {
      if (i + 1 < due.length) return this._showDueBanners(due, i + 1);
      this._countdown.resume();
      this._updateWaveButton();
    });
  }

  // Debug captures jump to a wave; earlier beats were never played.
  _skipStoryBefore(wave) {
    this.storyMgr.getDuePanels(MAPS[this.mapId].storyKey, wave - 1, new Set())
      .forEach(d => this._storyShown.add(d.wave));
  }

  // ─── Enemies ───────────────────────────────────────────────────────────────

  _updateEnemies(dt) {
    const path = this.pathMgr.path;
    // The hero is one body: it hard-stops one enemy and the rest of the wave
    // flows past. Tracked per frame rather than inside heroBlocksEnemy, which
    // is a pure eligibility test several callers share — the exclusivity is a
    // property of this pass over the queue, not of a hero/enemy pair.
    let heroHolding = false;
    for (const enemy of this.enemies) {
      enemy.update(dt);
      // Stun is full freeze: skip movement and melee. A boss mid-hatch or mid-break holds too.
      if (enemy.statusEffects.stun.active || enemy.hold > 0) continue;
      const blocker = this._checkSoldierBlock(enemy);
      if (blocker) {
        blocker.takeDamage(ENEMY_MELEE_DAMAGE * dt);
        if (enemy.strike?.(blocker)) this._drawEnemyBlow(enemy, blocker.drawnPosition());
        if (blocker.attackTimer <= 0) {
          this._dealDamage(enemy, blocker.damage, false, { source: soldierSource(blocker) });
          blocker.attackTimer = 1 / blocker.attackRate;
          blocker.strike?.(enemy);
          // Sparks where blade meets enemy, measured from the drawn soldier: the formation
          // offset moves the picture off the road point.
          if (this.particleSpawner) {
            const at = blocker.drawnPosition();
            this.particleSpawner.spawnMuzzleFlash((at.x + enemy.x) / 2, (at.y + enemy.y) / 2, SOLDIER_MUZZLE);
          }
        } else {
          blocker.windUp?.(enemy);
        }
        if (enemy.dead) continue;
        continue;
      }
      // Checked after soldiers so a soldier already holding this enemy wins and
      // it is not blocked twice. The hero does not strike back here: Hero.update
      // auto-attacks everything inside attackRange, which contains MELEE_RANGE.
      // `enemy.dead` matters only here: corpses are swept at the end of the
      // pass, so one a tower killed after the last sweep is still in the list
      // and would eat the single hold slot, waving the live enemy behind it
      // through. The simulator sweeps its dead before this loop, so without the
      // guard the two would disagree about who gets held.
      if (!heroHolding && !enemy.dead && heroBlocksEnemy(this.hero, enemy)) {
        heroHolding = true;
        this.hero.takeDamage(ENEMY_MELEE_DAMAGE * dt);
        if (enemy.strike?.(this.hero)) this._drawEnemyBlow(enemy, this.hero);
        continue;
      }
      enemy._sprite?.endAttack?.();
      let rem = enemy.currentSpeed * dt;
      while (rem > 0 && enemy.waypointIndex < path.length - 1) {
        const tgt = path[enemy.waypointIndex + 1];
        const dx = tgt.x - enemy.x, dy = tgt.y - enemy.y;
        const dist = Math.hypot(dx, dy);
        if (dist <= rem) {
          enemy.x = tgt.x; enemy.y = tgt.y;
          enemy.waypointIndex++;
          rem -= dist;
        } else {
          enemy.x += (dx / dist) * rem; enemy.y += (dy / dist) * rem;
          rem = 0;
        }
      }
      const aheadIdx = Math.min(enemy.waypointIndex + 1, path.length - 1);
      // Deadzoned: tight bends backtrack far enough in x to read as a real
      // leftward delta and would mirror the sprite mid-stride (see facing.js).
      enemy._sprite?.setFacing(facingDirX(facingTarget(path, enemy.waypointIndex, enemy.x, enemy.y).x - enemy.x, FACING_TURN_PX));
      enemy._sprite?.setHeading?.(path[aheadIdx].x - enemy.x, path[aheadIdx].y - enemy.y);
      // A tower-killed corpse finishing the path the same frame is a kill, not a
      // leak: it keeps its death FX and costs no life (the simulator sweeps its
      // dead before moving, so it never charged one either).
      if (!enemy.dead && enemy.waypointIndex >= path.length - 1) {
        // Death FX must not play for an enemy that reached the base.
        enemy.leaked = true;
        enemy.dead = true;
        const am = this.game.registry.get('audio');
        if (am) am.playSfx('life-lost');
        this.economy.loseLife(enemy.def.leakCost);
        this._pulseLifeLost();
        // The base fell: no later enemy in this pass may be melee-killed for gold
        // behind the results, which have already read the kills and gold.
        if (this.over) break;
      }
    }
    const dying = this.enemies.filter(e => e.dead);
    this.enemies = this.enemies.filter(e => !e.dead);
    const removed = dying.length;
    for (const enemy of dying) this._fadeOutDeadEnemy(enemy);
    if (removed > 0) {
      this._enemiesOnPath = Math.max(0, this._enemiesOnPath - removed);
      if (this._enemiesOnPath === 0) {
        const am = this.game.registry.get('audio');
        if (am) am.setCombatActive(false);
      }
    }
  }

  // DOM-only feedback: the HUD sits outside the canvas, so the lives counter and
  // the game frame are pulsed through CSS rather than a Phaser tween.
  _pulseLifeLost() {
    const lives = document.getElementById('stat-lives');
    pulseClass(lives?.parentElement, 'life-lost-pulse');
    pulseClass(document.getElementById('game'), 'life-lost-frame');
  }

  _drawEnemyBlow(enemy, at) {
    this.particleSpawner?.spawnMuzzleFlash(at.x, at.y, ENEMY_STRIKE_FX[deathClass(enemy.def.type)]);
  }

  _drawHeroBlow() {
    const { struck, heroId, x, y } = this.hero;
    const look = HERO_STRIKE_FX[heroId];
    this.particleSpawner?.spawnMuzzleFlash(struck.x, struck.y, look.fx);
    if (look.streak) {
      const { color, life, reach } = look.streak;
      const t = Math.min(1, reach / (Math.hypot(struck.x - x, struck.y - y) || 1));
      this.bolts.push({ x1: x + (struck.x - x) * t, y1: y + (struck.y - y) * t, x2: struck.x, y2: struck.y, color, life, maxLife: life });
    }
  }

  _fadeOutDeadEnemy(enemy) {
    if (!enemy.leaked) {
      const type = enemy.def.type;
      this.particleSpawner.spawnDeath(DEATH_FX[type] ? type : deathClass(type), enemy.x, enemy.y, enemy.def.color, this.speed);
      // Backstop: damage-dealt already covers kills; this is cooldown-gated, so a
      // kill that slipped past it still stops the frame at most once per cooldown.
      if (isHeavyHit(0, enemy.maxHp, true, type)) this._tryHitStop();
    }
    // Death art, when present, replaces the fade entirely: the entity has to
    // survive until animationcomplete or the one-shot never finishes.
    if (enemy.hasDeathAnimation?.()) {
      const falling = !enemy.leaked && Boolean(enemy.def.boss);
      if (falling) this._bossFalling = true;
      enemy.playDeathAnimation(() => {
        if (falling) this._bossFalling = false;
        enemy.destroy();
      });
      return;
    }
    this.tweens.add({
      targets: enemy,
      alpha: 0,
      duration: 300,
      onComplete: () => enemy.destroy(),
    });
  }

  _destroyDeadProjectile(p) {
    this._projectilePool.release(p);
  }

  _checkSoldierBlock(enemy) {
    for (const tower of this.placementManager.getTowers()) {
      if (tower.type !== 'barracks') continue;
      const blocker = findBlockingSoldier(enemy, tower.soldiers);
      if (blocker) return blocker;
    }
    return null;
  }

  // After _updateEnemies: a march halts on this frame's enemy positions, and the
  // block that follows lands on the next frame's _updateEnemies.
  _updateSoldiers(dt) {
    const reducedMotion = this.game.registry.get('ambientMotion') === false;
    for (const tower of this.placementManager.getTowers()) {
      if (tower.type !== 'barracks') continue;
      for (const soldier of tower.soldiers) soldier.update(dt, this.enemies, { reducedMotion });
    }
  }

  _updateHero(dt) {
    const aliveBeforeHero = this.enemies.filter(e => !e.dead);
    this.hero.update(dt, this.enemies);
    if (this.hero.struck) this._drawHeroBlow();
    for (const e of aliveBeforeHero) {
      if (e.dead) {
        const reward = this._killReward(e.reward);
        this.economy.earn(reward);
        if (reward > 0) this._coinFx?.spawn(e.x, e.y, reward);
        this.kills++;
        this._updateHUD();
      }
    }

    // Detect overcharge flip
    if (this.hero.overchargeActive !== this._heroOverchargeWasActive) {
      this._heroOverchargeWasActive = this.hero.overchargeActive;
      this._applyOvercharge(this.hero.overchargeActive);
    }

    // Emit HP/level/XP for UIScene
    this.game.events.emit('hero:update', {
      hp: this.hero.hp, maxHp: this.hero.maxHp, level: this.hero.level,
      xp: this.hero.xpProgress(),
    });

    // Cooldown tick (once per second)
    this._heroCooldownAccum += dt;
    if (this._heroCooldownAccum >= 1) {
      this._heroCooldownAccum -= 1;
      this.game.events.emit('hero:cooldown-tick', {
        q: Math.ceil(this.hero._timers.q),
        w: Math.ceil(this.hero._timers.w),
        e: Math.ceil(this.hero._timers.e),
      });
    }
  }

  _onAbility({ slot }) {
    const a = this.hero.def.abilities[slot];
    if (!a) return;

    if (a.aim) {
      if (this.hero.dead) return;
      if (this.hero._timers[slot] > 0) return;
      if (this.hero.level < this.hero.def.stats.abilityUnlockLevels[slot]) return;
      this._leaveBarracksModes();
      this._closeRadial();
      this.aimMode  = true;
      this._aimSlot = slot;
      this.game.events.emit('hero:aim-mode');
      this._syncCancelButton();
      return;
    }

    const result = this.hero.fireAbility(slot);
    if (!result) return;
    this._applyAbilityResult(slot, result);
  }

  _applyAbilityResult(slot, result) {
    switch (result.kind) {
      case 'overcharge':
        // SFX + tower buff handled reactively in _updateHero → _applyOvercharge
        break;
      case 'emp': {
        const am = this.game?.registry?.get('audio');
        if (am) am.playSfx('hero-emp');
        for (const e of this.enemies) e.applyStatus({ type: 'stun', duration: 3 });
        const EMP_RADIUS = 120;
        if (this.particleSpawner) this.particleSpawner.spawnHeroAbilityVFX('emp', this.hero.x, this.hero.y, EMP_RADIUS);
        this.events.emit('emp-pulse', { x: this.hero.x, y: this.hero.y, radius: EMP_RADIUS });
        break;
      }
      case 'airstrike':       this._handleAirstrike(result);    break;
      case 'deploy_turret':   this._handleDeployTurret(result); break;   // wired in T13
      case 'flame_wave':      this._handleFlameWave(result);    break;   // wired in T15
      case 'immolate':        this._handleImmolate(result);     break;   // wired in T15
      case 'firefield':       this._handleFirefield(result);    break;   // wired in T15
      case 'mark':            this._handleMark(result);         break;   // wired in T14
      case 'volley':          this._handleVolley(result);       break;   // wired in T14
      case 'phase_sprint':    this._handlePhaseSprint(result);  break;   // wired in T14
      case 'repair':          this._handleRepair(result);       break;   // wired in T13
      case 'power_surge':     this._handlePowerSurge(result);   break;   // wired in T13
      // unknown kind — no-op
    }
  }

  _triggerAimAbility(x, y) {
    if (!this._aimSlot) { this.aimMode = false; return; }
    const slot   = this._aimSlot;
    const result = this.hero.fireAbility(slot, { x, y });
    this._aimSlot = null;
    this.aimMode  = false;
    this.game.events.emit('hero:aim-cancel');
    this._syncCancelButton();
    if (!result) return;
    this._applyAbilityResult(slot, result);
  }

  _handleAirstrike(result) {
    const am = this.game?.registry?.get('audio');
    if (am) am.playSfx('hero-airstrike');
    if (this.particleSpawner) this.particleSpawner.spawnHeroAbilityVFX('airstrike', result.x, result.y, result.radius);
    this.events.emit('airstrike-impact', { x: result.x, y: result.y });
    for (const e of this.enemies) {
      if (Math.hypot(e.x - result.x, e.y - result.y) <= result.radius) {
        this._dealDamage(e, result.damage, true, { isAoe: true, abilityLabel: 'AIRSTRIKE', source: heroAbilitySource('rael', 'airstrike') });
      }
    }
    // Particle burst at impact point (kept as in-game additional flair)
    this._addParticle(result.x, result.y, 0xff6400, 18);
    for (let i = 0; i < 8; i++) {
      const angle = (Math.PI * 2 * i) / 8;
      this._addParticle(
        result.x + Math.cos(angle) * 28,
        result.y + Math.sin(angle) * 28,
        0xff8800,
        8
      );
    }
  }

  _updateSentries(dt) {
    this._sentries = this._sentries.filter(s => s.update(dt, this.enemies));
  }

  _handleDeployTurret(result) {
    for (const s of this._sentries) s.destroy();
    this._sentries = [new SentryTurret(this, { x: result.x, y: result.y, ownerHeroId: this.hero.heroId })];
    const am = this.game?.registry?.get('audio');
    if (am) am.playSfx('hero-overcharge');
  }

  _handleRepair(result) {
    this.hero.hp = Math.min(this.hero.maxHp, this.hero.hp + result.healHero);
    this.hero._redrawHpBar();
    for (const tower of this.placementManager.getTowers()) {
      if (tower.type !== 'barracks') continue;
      for (const soldier of tower.soldiers) {
        if (soldier.dead) continue;
        if (Math.hypot(soldier.x - this.hero.x, soldier.y - this.hero.y) <= result.soldierRadius) {
          soldier.heal();
        }
      }
    }
    const am = this.game?.registry?.get('audio');
    if (am) am.playSfx('hero-respawn');
  }

  _handlePowerSurge(result) {
    const affected = [];
    for (const tower of this.placementManager.getTowers()) {
      if (Math.hypot(tower.x - result.x, tower.y - result.y) <= result.radius) {
        applyFireRateMod(tower, 'powerSurge', result.fireRateMult);
        affected.push(tower);
      }
    }
    this.time.delayedCall(result.duration * 1000, () => {
      for (const t of affected) clearFireRateMod(t, 'powerSurge');
    });
    const am = this.game?.registry?.get('audio');
    if (am) am.playSfx('hero-overcharge');
  }
  _handleMark(result) {
    if (result.target && !result.target.dead) {
      result.target.applyStatus({ type:'vulnerable', duration: result.duration, multiplier: result.multiplier });
    }
    const am = this.game?.registry?.get('audio');
    if (am) am.playSfx('hero-attack');
  }

  _handleVolley(result) {
    let hits = 0;
    const g = this.add.graphics().setDepth(GROUND_FX_DEPTH);
    g.lineStyle(2, 0x3fb950, 1);
    for (const e of this.enemies) {
      if (e.dead) continue;
      if (hits >= result.maxTargets) break;
      if (Math.hypot(e.x - result.x, e.y - result.y) <= result.range) {
        if (typeof g.lineBetween === 'function') {
          g.lineBetween(result.x, result.y, e.x, e.y);
        }
        this._dealDamage(e, result.damage, false);
        hits++;
      }
    }
    this.time.delayedCall(250, () => g.destroy());
    const am = this.game?.registry?.get('audio');
    if (am) am.playSfx('hero-attack');
  }

  _handlePhaseSprint(result) {
    this.hero.cloaked         = true;
    this.hero._cloakTimer     = result.cloakDuration;
    this.hero._moveSpeedMult  = result.speedMult;
    const am = this.game?.registry?.get('audio');
    if (am) am.playSfx('hero-overcharge');
  }
  _handleFlameWave(result) {
    const facingAngle = result.facingX >= 0 ? 0 : Math.PI;
    for (const e of this.enemies) {
      if (e.dead) continue;
      const dx = e.x - result.x, dy = e.y - result.y;
      const dist = Math.hypot(dx, dy);
      if (dist > result.length) continue;
      const angleToEnemy = Math.atan2(dy, dx);
      let diff = Math.abs(angleToEnemy - facingAngle);
      if (diff > Math.PI) diff = 2 * Math.PI - diff;
      if (diff <= result.halfAngle) {
        this._dealDamage(e, result.damage, false);
        e.applyStatus({ type:'burn', duration: result.burn.duration, dps: result.burn.dps });
      }
    }
    const g = this.add.graphics().setDepth(GROUND_FX_DEPTH);
    g.fillStyle(0xff6600, 0.4);
    g.beginPath();
    g.moveTo(result.x, result.y);
    const dir = result.facingX >= 0 ? 1 : -1;
    g.lineTo(result.x + result.length * dir * Math.cos(result.halfAngle), result.y - result.length * Math.sin(result.halfAngle));
    g.lineTo(result.x + result.length * dir * Math.cos(result.halfAngle), result.y + result.length * Math.sin(result.halfAngle));
    g.closePath();
    g.fillPath();
    this.time.delayedCall(250, () => g.destroy());
  }

  _handleImmolate(result) {
    this.hero._attackDamageMult = result.attackDamageMult;
    if (this.hero._attackDmgRevertEvt) {
      this.hero._attackDmgRevertEvt.remove(false);
    }
    this._areaEffects.add({
      followsTarget: this.hero,
      radius: result.radius, duration: result.duration, dps: result.dps,
      sourceTag: heroAbilitySource(this.hero.heroId, 'immolate'),
      drawFn: (g) => {
        g.clear();
        g.lineStyle(2, 0xff6600, 0.6);
        g.strokeCircle(0, 0, result.radius);
      },
    });
    this.hero._attackDmgRevertEvt = this.time.delayedCall(result.duration * 1000, () => {
      this.hero._attackDamageMult = 1.0;
      this.hero._attackDmgRevertEvt = null;
    });
  }

  _handleFirefield(result) {
    this._areaEffects.add({
      x: result.x, y: result.y,
      radius: result.radius, duration: result.duration, dps: result.dps,
      slowFactor: result.slowFactor,
      sourceTag: heroAbilitySource(this.hero.heroId, 'firefield'),
      drawFn: (g) => {
        g.clear();
        g.fillStyle(0xff4400, 0.25);
        g.fillCircle(0, 0, result.radius);
        g.lineStyle(2, 0xff6600, 0.5);
        g.strokeCircle(0, 0, result.radius);
      },
    });
  }

  _triggerAirstrike(x, y) { this._triggerAimAbility(x, y); }

  _applyOvercharge(active) {
    if (active) {
      const am = this.game.registry.get('audio');
      if (am) am.playSfx('hero-overcharge');
    }
    for (const tower of this.placementManager.getTowers()) {
      if (!tower.fireRate) continue;
      if (active) {
        applyFireRateMod(tower, 'overcharge', 1.5);
        if (this.particleSpawner) this.particleSpawner.spawnHeroAbilityVFX('overcharge', tower.x, tower.y, 0);
      } else {
        clearFireRateMod(tower, 'overcharge');
      }
    }
  }

  // ─── Towers ────────────────────────────────────────────────────────────────

  _updateTowers(dt) {
    for (const tower of this.placementManager.getTowers()) {
      tower.updatePop(dt);
      if (!tower.fireRate) continue;
      tower.cooldown = Math.max(0, tower.cooldown - dt);
      // Art with real headings follows its target while it reloads.
      const turns = tower._sprite?.turns;
      if (tower.cooldown > 0 && !turns) continue;
      const inRange = [];
      for (const enemy of this.enemies) {
        if (Math.hypot(enemy.x - tower.x, enemy.y - tower.y) <= tower.range) inRange.push(enemy);
      }
      const best = pickTarget(tower.targetMode, tower, inRange);
      if (best && turns) tower._sprite.turnToward(best.x - tower.x, best.y - tower.y, TOWER_TURN_RATE, dt);
      if (tower.cooldown > 0) continue;
      if (best) {
        // Fully round before the shot, so it leaves the barrel.
        if (turns) tower._sprite.setHeading(best.x - tower.x, best.y - tower.y);
        const am = this.game.registry.get('audio');
        if (am) am.playSfx(towerFireSfxKey(tower.type, tower.branch, SFX_KEYS));
        // Shots leave the drawn art, which a tier scale lifts off the pad (S6).
        const m = tower.muzzlePoint();
        if (this.particleSpawner) this.particleSpawner.spawnMuzzleFlash(m.x, m.y, tower.type, tower.level, tower.branch);
        for (const target of shotTargets(tower.shots ?? 1, best, inRange, compareTargets(tower.targetMode, tower))) {
          this.projectiles.push(this._projectilePool.acquire({
            x: m.x, y: m.y, target,
            damage: tower.damage, splashRadius: tower.splashRadius,
            pierce: tower.pierce, slowFactor: tower.slow,
            color: PROJ_COLORS[tower.type] ?? 0xffffff,
            towerType: tower.type,
            tier: tower.level, branch: tower.branch,
            chain: tower.chain, cluster: tower.cluster,
            slowedMult: tower.slowedMult, bossStun: tower.bossStun,
            slowDuration: TOWER_SLOW_DURATION,
          }));
        }
        tower.cooldown = 1 / tower.fireRate;
        // No deadzone, unlike the enemy path (systems/facing.js): a tower's
        // target jumps between discrete enemies rather than tracking a dense
        // path, so there is no hairpin backtrack to filter out.
        tower._sprite?.setFacing(best.x - tower.x);
        tower._sprite?.setState('attack');
      }
    }
  }

  // ─── Projectiles ───────────────────────────────────────────────────────────

  _updateProjectiles(dt) {
    for (const proj of this.projectiles) {
      if (proj.target && !proj.target.dead) {
        proj.targetX = proj.target.x;
        proj.targetY = proj.target.y;
      }
      const dx = proj.targetX - proj.x, dy = proj.targetY - proj.y;
      const dist = Math.hypot(dx, dy);
      if (dist < PROJECTILE_HIT_RADIUS) {
        this._onProjectileHit(proj);
        proj.dead = true;
      } else {
        const step = Math.min(proj.speed * dt, dist);
        proj.x += (dx / dist) * step;
        proj.y += (dy / dist) * step;
        proj.updateVisual();
        this.particleSpawner?.emitTrail(proj, dt);
      }
    }
    for (const p of this.projectiles) {
      if (p.dead) this._destroyDeadProjectile(p);
    }
    this.projectiles = this.projectiles.filter(p => !p.dead);
  }

  _onProjectileHit(proj) {
    const source = { kind: 'tower', type: proj.towerType, tier: proj.tier, branch: proj.branch };
    this.particleSpawner?.spawnImpact(proj.fx.impact, proj.targetX, proj.targetY);
    const targetWasHit = !!(proj.target && !proj.target.dead);
    const records = resolveHit(proj, this.enemies, {
      isSlowed: e => e.statusEffects.slow.active,
      isBoss: e => isBossType(e.def.type),
    });
    for (const rec of records) {
      // An earlier record in this same hit (a cluster bomblet) may have killed it.
      if (rec.enemy.dead) continue;
      this._dealDamage(rec.enemy, rec.amount, proj.pierce, { source, isAoe: rec.isAoe, hitMult: rec.hitMult });
      // Status only lands on a survivor; a corpse has nothing to slow or stun.
      if (!rec.enemy.dead) {
        if (rec.slow) rec.enemy.applyStatus({ type: 'slow', ...rec.slow });
        if (rec.stun) rec.enemy.applyStatus({ type: 'stun', ...rec.stun });
      }
      if (rec.chainFrom) {
        this.bolts.push({
          x1: rec.chainFrom.x, y1: rec.chainFrom.y, x2: rec.enemy.x, y2: rec.enemy.y,
          color: PROJ_COLORS[proj.towerType] ?? 0xffffff,
          life: CHAIN_BOLT.duration, maxLife: CHAIN_BOLT.duration,
        });
      }
    }
    if (proj.cluster) {
      for (const pt of clusterPoints(proj)) this.particleSpawner?.spawnImpact(proj.fx.impact, pt.x, pt.y);
    }
    if (proj.splashRadius > 0) this._addParticle(proj.targetX, proj.targetY, 0xff8800, 14);
    else if (targetWasHit) this._addParticle(proj.targetX, proj.targetY, proj.color, 7);
  }

  _dealDamage(enemy, damage, pierce, opts = {}) {
    enemy.takeDamage(damage, { pierce, ...opts });
    if (enemy.dead) {
      const reward = this._killReward(enemy.reward);
      this.economy.earn(reward);
      if (reward > 0) this._coinFx?.spawn(enemy.x, enemy.y, reward);
      this.kills++;
      this._updateHUD();
      // Central flash
      this._addParticle(enemy.x, enemy.y, enemy.def.color, 10);
      // Radial burst
      for (let i = 0; i < 6; i++) {
        const angle = (Math.PI * 2 * i) / 6;
        this._addParticle(
          enemy.x + Math.cos(angle) * enemy.def.radius * 0.8,
          enemy.y + Math.sin(angle) * enemy.def.radius * 0.8,
          enemy.def.color,
          5
        );
      }
    }
  }

  // ─── Particles ─────────────────────────────────────────────────────────────

  _addParticle(x, y, color, size) {
    this.particles.push({ x, y, color, radius: size * 0.3, maxLife: 0.3, life: 0.3, alpha: 1 });
  }

  _updateParticles(dt) {
    for (const p of this.particles) {
      p.life -= dt; p.radius += dt * 28; p.alpha = Math.max(0, p.life / p.maxLife);
    }
    this.particles = this.particles.filter(p => p.life > 0);
    for (const b of this.bolts) b.life -= dt;
    this.bolts = this.bolts.filter(b => b.life > 0);
  }

  // ─── Input ─────────────────────────────────────────────────────────────────

  // Canvas tap entry point: InputController calls this on release. The order
  // (aim -> reposition -> radial -> tower -> inspect -> build -> pad -> hero)
  // lives in resolveTap.
  _onTap(mx, my) {
    const hits = this._tapHits(mx, my);
    this._runTapAction(resolveTap(this._modeState(), hits), mx, my, hits);
    this._syncCancelButton();
  }

  _modeState() {
    return {
      aimSlot:       this.aimMode ? this._aimSlot : null,
      repositioning: !!(this.repositionMode && this.repositioningBarracks),
      rallying:      !!(this.rallyMode && this.rallyBarracks),
      selectedType:  this.selectedType,
      heroDead:      !!this.hero?.dead,
      radial:        this.radial?.isOpen ? { kind: this.radial.kind, target: this.radial.target } : null,
    };
  }

  // Radii: tower 22px, build slot 22px (60px once a tower is picked, as its
  // preview shows), path 40px. inspectableAt does not pin, so asking it costs
  // nothing when an earlier step wins.
  _tapHits(mx, my) {
    return {
      tower:       this.placementManager.getTowers().find(t => Math.hypot(t.x - mx, t.y - my) < TAP_TOWER_RADIUS) ?? null,
      slot:        this.placementManager.getNearestSlot(mx, my, this.selectedType ? BUILD_SNAP_RADIUS : TAP_SLOT_RADIUS, true),
      onPath:      this.pathMgr.isOnPath(mx, my, TAP_PATH_RADIUS),
      inspectable: this.inspector?.inspectableAt(mx, my) ?? null,
    };
  }

  _runTapAction(action, mx, my, hits) {
    if (action.closeRadial) this._closeRadial();
    if (action.clearBuild) {
      this.selectedType = null;
      this._deselectButtons();
    }
    switch (action.type) {
      case 'fireAim':     this._triggerAimAbility(mx, my); break;
      case 'reposition':  this._repositionTo(mx, my); break;
      case 'rally':       this._rallyTo(mx, my); break;
      case 'openRing':    this._openRing(action.tower); break;
      case 'openBuild':   this._openBuild(action.slot); break;
      // tryClickInspect agrees with inspectableAt (same hit test), so a pin
      // decision is always consumed — a same-target tap dismisses, as today.
      case 'pin':         this.inspector.tryClickInspect(mx, my); break;
      case 'place':       this._placeAt(hits.slot, this.selectedType); break;
      case 'cancelBuild':
        // Nothing to build on here. Cancel the armed selection instead of
        // swallowing the click: leaving it armed made every subsequent click a
        // silent no-op too, because the build step wins before the hero move.
        // A player who clicked a tower button to see what it did could then
        // never move the hero again, with nothing on screen saying why.
        this.selectedType = null;
        this._deselectButtons();
        this._toast('No build slot there — build cancelled');
        break;
      case 'moveHero':    this.hero.moveToProgress(this.pathMgr.getNearestPathProgress(mx, my)); break;
      case 'offPath':     this._toast('Hero can only move along the path'); break;
      // 'none': a dead hero, or a tap that only closed the radial.
    }
  }

  _repositionTo(mx, my) {
    const barracks = this.repositioningBarracks;
    // Tapping the barracks itself backs out, as in rally mode. Without this, on pads whose
    // neighbour is inside the snap radius the tap would relocate it.
    if (Math.hypot(barracks.x - mx, barracks.y - my) < TAP_TOWER_RADIUS) { this._cancelMode(); return; }
    // requireFree=true with a 60px reposition snap range (looser than the 22px
    // placement radius because the player is dragging, not single-clicking).
    const slot = this.placementManager.getNearestSlot(mx, my, REPOSITION_SNAP_RADIUS, true);
    this.repositionMode = false;
    this.repositioningBarracks = null;
    // Clears the ring now: under a user pause update() does not run.
    this._drawRallyOverlay();
    // No valid target — cancel reposition silently.
    if (!slot) return;
    // Free the old slot, occupy the new one, move barracks.
    const zones = this.placementManager.getZones();
    zones[barracks.zoneIndex].occupied = false;
    zones[slot.slotIndex].occupied = true;
    barracks.zoneIndex = slot.slotIndex;
    barracks.setPosition(slot.x, slot.y);
    // Depth is y-sorted but Tower only derives it at construction; without this a moved
    // barracks keeps its old pad's layer.
    barracks.setDepth(unitDepth(slot.y));
    // The squad walks to the new pad's road point rather than staying behind.
    barracks.setRallyPoint(this.pathMgr.getNearestPathProgress(slot.x, slot.y), this.enemies);
    this._repaintStaticLayers();
    this._drawTierRings();
  }

  // A miss toasts and stays in the mode (C2); the barracks itself, Cancel or
  // Escape exits. Only a valid road point inside the range plants the flag.
  _rallyTo(mx, my) {
    const barracks = this.rallyBarracks;
    if (!this.placementManager.getTowers().includes(barracks)) { this._cancelMode(); return; }
    if (Math.hypot(barracks.x - mx, barracks.y - my) < TAP_TOWER_RADIUS) { this._cancelMode(); return; }
    const t = this._rallyTarget(mx, my);
    if (!t.onRoad) { this._toast('Rally on the road'); return; }
    if (!t.inRange) { this._toast('Too far — rally inside the ring'); return; }
    barracks.setRallyPoint(t.progress, this.enemies);
    this._cancelMode();
  }

  _rallyTarget(x, y) {
    const b = this.rallyBarracks;
    return resolveRallyTarget({
      x, y, pathMgr: this.pathMgr, centre: { x: b.x, y: b.y }, range: b.range, tapRadius: TAP_PATH_RADIUS,
    });
  }

  _placeAt(slot, type) {
    const tower = this.placementManager.placeTower(slot.slotIndex, type, this);
    if (!tower) { this._toast('Not enough gold!'); return; }
    // One pick, one tower: left armed, a second press of the same button would
    // switch it off, and a hero move beside a bay would buy another tower.
    this.selectedType = null;
    this._deselectButtons();
    this._playTowerPop(tower, BUILD_POP);
    this._repaintStaticLayers();
    if (type === 'barracks') {
      tower.soldierPathProgress = this.pathMgr.getNearestPathProgress(slot.x, slot.y);
      tower.spawnSoldiers(this, this.pathMgr.getPathPoints());
    }
    this._drawTierRings();
  }

  // ─── Modes (build / aim / reposition) ──────────────────────────────────────

  _cancelMode() {
    const wasAiming = this.aimMode;
    this.selectedType = null;
    this._deselectButtons();
    this.aimMode  = false;
    this._aimSlot = null;
    if (wasAiming) this.game.events.emit('hero:aim-cancel');
    this.repositionMode = false;
    this.repositioningBarracks = null;
    this.rallyMode = false;
    this.rallyBarracks = null;
    // Redrawn here, not only in update(), so a cancel while paused clears it.
    this._drawRallyOverlay();
    this._closeRadial();
    this._syncCancelButton();
  }

  // Newest intent wins (ruling 16): arming a tower or an aim drops a pending
  // rally or Move, or the next tap would still go to it and the build would be
  // silently ignored. Callers sync Cancel afterwards.
  _leaveBarracksModes() {
    const had = this.repositionMode || this.rallyMode;
    this.repositionMode = false;
    this.repositioningBarracks = null;
    this.rallyMode = false;
    this.rallyBarracks = null;
    if (had) this._drawRallyOverlay();
  }

  // Escape arrives here for every press; with no mode it must not swallow it,
  // so the inspector and overlays keep their own Escape handling.
  _onUiCancel() {
    if (hasMode(this._modeState())) this._cancelMode();
  }

  _bindCancelButton() {
    document.getElementById('cancel-btn').addEventListener('click', () => this._cancelMode());
  }

  // Unit tests drive mode changes against partial DOMs, hence the null guard.
  // Hidden once the level has ended: a mode left armed is moot on the result screen.
  _syncCancelButton() {
    const btn = document.getElementById('cancel-btn');
    if (!btn) return;
    btn.hidden = !(hasMode(this._modeState()) && !this.over && !this.won);
  }

  _selectTowerType(type, btn) {
    this._leaveBarracksModes();
    if (this.selectedType === type) {
      this.selectedType = null;
      this._deselectButtons();
    } else {
      this._closeRadial();
      this.selectedType = type;
      this._deselectButtons();
      btn.classList.add('selected');
    }
    this._syncCancelButton();
  }

  _hideTowerTooltip() {
    const tt = document.getElementById('tower-tooltip');
    if (tt) tt.style.display = 'none';
  }

  _clearTooltipLinger() {
    clearTimeout(this._tooltipLinger);
    this._tooltipLinger = null;
  }

  _showTowerTooltip(btn) {
    const type = btn.dataset.type;
    const def  = TOWER_DEFS[type];
    if (!def) return;
    const tt = this._fillTowerTooltip(type, this._towerCost(type));
    // Shown before measuring: display:none has no size. The tower buttons sit
    // in the right HUD rail, so the tooltip opens to their left, over the map.
    tt.style.display = 'block';
    const { left, top } = placeLeftOf({
      anchor: railAnchorRect(btn),
      size: { width: tt.offsetWidth, height: tt.offsetHeight },
      area: { width: window.innerWidth, height: window.innerHeight },
      gap: PEEK_GAP_PX,
      margin: PANEL_EDGE_MARGIN,
    });
    tt.style.left = `${left}px`;
    tt.style.top  = `${top}px`;
  }

  _deselectButtons() {
    document.querySelectorAll('.tower-btn').forEach(b => b.classList.remove('selected'));
  }

  // Name/cost/effective/weak for a tower type, shared by the rail button
  // tooltip and the build radial's item peek. `cost` is what the caller
  // charges, so the radial can show the meta-discounted price.
  _fillTowerTooltip(type, cost) {
    const def = TOWER_DEFS[type];
    const m = describeMatchups({ kind: 'tower', type, tier: 1, branch: null });
    const renderEnemyNames = (types) => types.map(shortEnemyName).join(', ');
    const tt = document.getElementById('tower-tooltip');
    tt.replaceChildren();
    this._tooltipHeader(tt, `${def.icon} ${def.name} — ${cost}g`);
    if (m.effective.length) this._tooltipLine(tt, `Effective vs: ${renderEnemyNames(m.effective)}`, 'tt-line-good');
    if (m.weak.length)      this._tooltipLine(tt, `Weak vs: ${renderEnemyNames(m.weak)}`, 'tt-line-bad');
    return tt;
  }

  _tooltipHeader(tt, text) {
    const header = document.createElement('strong');
    header.textContent = text;
    tt.appendChild(header);
  }

  _tooltipLine(tt, text, className = 'tt-line') {
    const line = document.createElement('span');
    line.className = className;
    line.textContent = text;
    tt.appendChild(line);
    return line;
  }

  // ─── Radial menus ──────────────────────────────────────────────────────────

  // The presenter listens on static #radial markup that outlives the scene;
  // destroy() in shutdown removes every listener, so a replay wires one copy.
  _createRadial() {
    this.radial = new RadialMenu(document, {
      onActivate: (item) => this._onRadialActivate(item),
      onPreview:  (item) => this._onRadialPreview(item),
      onPeek:     (item, rect) => this._onRadialPeek(item, rect),
    });
  }

  _openBuild(slot) {
    if (this.over || this.won) return;
    this._closeRadial();
    this._buildSlot = slot;
    this.radial.open({
      kind: 'build', anchor: { x: slot.x, y: slot.y }, items: this._buildItems(), hub: this._hubLines(), target: slot,
    });
    this._syncCancelButton();
  }

  _openRing(tower) {
    if (this.over || this.won) return;
    this._closeRadial();
    this.selectedTower = tower;
    tower.showRange();
    this.radial.open({
      kind: 'tower', anchor: { x: tower.x, y: tower.y }, items: this._ringItems(tower), hub: this._hubLines(), target: tower,
    });
    this._syncCancelButton();
  }

  _closeRadial() {
    if (!this.radial?.isOpen) return;
    this.selectedTower?.hideRange();
    this.selectedTower = null;
    // Cleared before close(): its preview-clear callback must not re-render a build hub.
    this._buildSlot = null;
    this.radial.close();
    // close() reports the peek ended, which would start a linger; a closed
    // radial leaves nothing floating.
    this._clearTooltipLinger();
    this._hideTowerTooltip();
    this._peekConfirming = false;
    this.inspector?.hidePeek();
    this._previewGfx?.clear();
    this._syncCancelButton();
  }

  // What placeTower charges (its meta discount included), so the rail, the pad
  // highlight and the build radial never disagree about a price.
  _towerCost(type) {
    return Math.round(TOWER_DEFS[type].cost * (this._towerCostMult ?? 1));
  }

  _buildItems() {
    return buildItems({ towerDefs: TOWER_DEFS, gold: this.economy.gold, costMult: this._towerCostMult });
  }

  _ringItems(tower) {
    return ringItems({ tower, towerDefs: TOWER_DEFS, map: MAPS[this.mapId], maps: MAPS, gold: this.economy.gold });
  }

  // Runs on every economy:update (via _updateHUD) and after an upgrade, so
  // item states track gold live and a bought tier re-renders in place.
  _refreshRadial() {
    if (!this.radial?.isOpen) return;
    if (this.radial.kind === 'build') {
      this.radial.refresh(this._buildItems(), this._hubLines());
      return;
    }
    const tower = this.selectedTower;
    if (!this.placementManager.getTowers().includes(tower)) { this._closeRadial(); return; }
    this.radial.refresh(this._ringItems(tower), this._hubLines());
  }

  // The hub never carries item text: at 11 CSS px a name does not fit it on a
  // phone, so names, deltas and the confirm prompt live in the item peek.
  _hubLines() {
    return this._buildSlot ? [BUILD_HUB] : ringHub(this.selectedTower, TOWER_DEFS);
  }

  _onRadialActivate(item) {
    if (item.id === RADIAL_HUB) { this._closeRadial(); return; }
    // RadialMenu reports not-ready items too: they must never buy, only say why.
    if (item.state !== 'ready') { this._explainUnready(item); return; }
    if (item.towerType) { this._buildFromRadial(item.towerType); return; }
    switch (item.id) {
      case 'upgrade':    this._upgradeSelectedTower(); break;
      case 'branchA':
      case 'branchB':    this._upgradeSelectedTower(item.branch); break;
      case 'sell':       this._sellSelectedTower(); break;
      case 'reposition': this._startReposition(); break;
      case 'rally':      this._startRally(); break;
      case 'target':     this._cycleTargetMode(); break;
    }
  }

  _cycleTargetMode() {
    this.selectedTower.targetMode = nextTargetMode(this.selectedTower.targetMode);
    this._refreshRadial();
  }

  _explainUnready(item) {
    if (item.state === 'disabled') this._toast('Not enough gold!');
    else if (item.state === 'locked') this._toast(`🔒 Unlocked on Map ${unlockMapNumber(item.tier, MAPS)}`);
  }

  _buildFromRadial(type) {
    const slot = this._buildSlot;
    this._closeRadial();
    this._placeAt(slot, type);
  }

  // Redrawn on change, not in update(), so it still updates while paused.
  _onRadialPreview(item) {
    const g = this._previewGfx;
    g?.clear();
    const at = this._buildSlot ?? this.selectedTower;
    if (!item || !g || !at) return;
    const radius = this._buildSlot
      ? previewRange(item.range, this._towerRangeMult)
      : previewRadius(item, { rangeMult: at._rangeMult, currentRange: at.range });
    if (radius == null) return;
    const ok = item.state === 'ready';
    g.lineStyle(2, ok ? PREVIEW_OK : PREVIEW_BAD, 0.5);
    g.strokeCircle(at.x, at.y, radius);
    if (ok) {
      g.fillStyle(PREVIEW_OK, 0.07);
      g.fillCircle(at.x, at.y, radius);
    }
  }

  // `item` null means the peek gesture ended; linger as the rail peeks do.
  _onRadialPeek(item, rect) {
    this._clearTooltipLinger();
    if (!item) {
      // A lapsed or spent confirm must not keep saying "Tap again".
      if (this._peekConfirming) {
        this._peekConfirming = false;
        this._hideTowerTooltip();
        return;
      }
      this._tooltipLinger = setTimeout(() => {
        this._hideTowerTooltip();
        this.inspector?.hidePeek();
      }, PEEK_LINGER_MS);
      return;
    }
    this._peekConfirming = false;
    if (item.id === RADIAL_HUB) {
      // Hidden either way: an item peek must not outlive the move to the hub.
      this._hideTowerTooltip();
      // A build radial's hub has no tower to describe.
      if (this.selectedTower) this.inspector?.peekTower(this.selectedTower, rect);
      return;
    }
    // A ring item with no ring tower is a stale event from a closed radial.
    if (!item.towerType && !this.selectedTower) return;
    this.inspector?.hidePeek();
    const tt = item.towerType ? this._fillTowerTooltip(item.towerType, item.cost) : this._fillRingPeek(item);
    // The touch two-tap confirm prompt: the hub is too small for it on a phone.
    this._peekConfirming = this.radial?.armedId === item.id;
    if (this._peekConfirming) tt.prepend(this._tooltipLine(tt, 'Tap again to confirm', 'tt-line-confirm'));
    // Shown before measuring: display:none has no size.
    tt.style.display = 'block';
    const { left, top } = placeBeside(
      rect,
      { width: tt.offsetWidth, height: tt.offsetHeight },
      mapRectPage(document),
      PEEK_GAP_PX,
      PANEL_EDGE_MARGIN,
    );
    tt.style.left = `${left}px`;
    tt.style.top  = `${top}px`;
  }

  _fillRingPeek(item) {
    const tower = this.selectedTower;
    const def = TOWER_DEFS[tower.type];
    const tt = document.getElementById('tower-tooltip');
    tt.replaceChildren();
    switch (item.id) {
      case 'upgrade':
        if (item.state === 'maxed') { this._tooltipHeader(tt, `${def.name}: maximum level`); break; }
        this._tooltipHeader(tt, `⬆ ${item.name} — ${item.cost}g`);
        this._tooltipLine(tt, describeUpgradeDelta(tower, item.tier));
        if (item.state === 'locked') this._tooltipLine(tt, `🔒 Unlocked on Map ${unlockMapNumber(item.tier, MAPS)}`, 'tt-line-bad');
        break;
      case 'branchA':
      case 'branchB': {
        const p = describeBranchPreview({
          towerType: tower.type, branch: item.branch, damageMult: tower._damageMult ?? 1, locked: item.state === 'locked',
        });
        this._tooltipHeader(tt, `${p.label} — ${item.cost}g`);
        this._tooltipLine(tt, p.effect);
        this._tooltipLine(tt, describeUpgradeDelta(tower, 4, item.branch));
        if (p.matchup) this._tooltipLine(tt, p.matchup, 'tt-line-good');
        // The branch pick is the purchase the armour floor changes most.
        if (p.armourRows.length) appendArmourRows(this._tooltipLine(tt, '🛡 ', 'tt-line-armour'), p.armourRows);
        if (p.lockText) this._tooltipLine(tt, p.lockText, 'tt-line-bad');
        break;
      }
      case 'sell':
        this._tooltipHeader(tt, `Sell ${def.name}`);
        this._tooltipLine(tt, `Refund ${sellRefund(tower.totalCost)}g`);
        break;
      case 'reposition':
        this._tooltipHeader(tt, 'Move');
        this._tooltipLine(tt, 'Then tap a free pad to move this barracks there.');
        break;
      case 'target': {
        const mode = targetMode(tower.targetMode);
        this._tooltipHeader(tt, `Target: ${mode.label}`);
        this._tooltipLine(tt, mode.hint);
        break;
      }
      case 'rally':
        this._tooltipHeader(tt, 'Rally');
        this._tooltipLine(tt, 'Then tap the road inside the ring to send the squad there.');
        break;
    }
    return tt;
  }

  _upgradeSelectedTower(branch = null) {
    if (!this.selectedTower) return;
    const tower = this.selectedTower;
    const map   = MAPS[this.mapId];
    const nextLevel = tower.level + 1;
    if (tower.level >= 4 || nextLevel > map.maxTierAllowed) return;
    if (!this.placementManager.upgradeTower(tower, nextLevel, branch)) {
      this._toast('Not enough gold!');
      return;
    }
    if (tower.type === 'barracks') {
      tower._rebuildSoldiers(this, this.pathMgr.getPathPoints());
    }
    this._playTowerPop(tower, UPGRADE_POP);
    this._refreshRadial();
    this._drawTierRings();
    // update() is stopped under the user pause and new embers start hidden, so
    // pose them now (E24). The frozen _fxTime leaves the other towers as they were.
    this._updateTowerLooks();
  }

  // `pop` is BUILD_POP/UPGRADE_POP: the ring burst always plays, the scale pop
  // is skipped under reduced motion.
  _playTowerPop(tower, pop) {
    this.particleSpawner?.spawnImpact(pop.burstEffect, tower.x, tower.y);
    if (this.game.registry.get('ambientMotion') === false) return;
    tower.startPop(pop);
  }

  _playSellFx(x, y, refund) {
    this.particleSpawner?.spawnImpact(SELL_FX.burstEffect, x, y);
    this.particleSpawner?.spawnImpact(SELL_FX.smokeEffect, x, y);
    this._coinFx?.spawn(x, y, refund);
  }

  _sellSelectedTower() {
    const tower = this.selectedTower;
    if (!tower) return;
    // Closed first so the ring hides the range while the tower still exists.
    this._closeRadial();
    // Read the position first: sellTower destroys the tower. The tower is still
    // removed this frame; only the effects play on after it.
    const { x, y } = tower;
    const refund = this.placementManager.sellTower(tower);
    this._playSellFx(x, y, refund);
    this._repaintStaticLayers();
    this._drawTierRings();
  }

  _startReposition() {
    const barracks = this.selectedTower;
    if (barracks?.type !== 'barracks') return;
    this._closeRadial();
    this.repositionMode = true;
    this.repositioningBarracks = barracks;
    // The cursor starts on the barracks, and a tap there cancels, so the first frame is always the cancel ring on its own pad.
    this._buildCursorX = barracks.x;
    this._buildCursorY = barracks.y;
    this._syncCancelButton();
    this._redrawZones();
    // Drawn now as well as per frame: under a user pause update() does not run.
    this._drawRallyOverlay();
    // _repositionTo snaps the tap to the nearest free pad and moves the barracks there.
    this._toast('Tap a free pad to move the barracks there');
  }

  _startRally() {
    const barracks = this.selectedTower;
    if (barracks?.type !== 'barracks') return;
    this._closeRadial();
    this.rallyMode = true;
    this.rallyBarracks = barracks;
    // S1: the ghost opens on the squad's current rally point; the next in-map
    // pointer event moves the cursor and the ghost follows it from there.
    const here = pointAtProgress(this.pathMgr.getPathPoints(), barracks.soldierPathProgress);
    this._buildCursorX = here.x;
    this._buildCursorY = here.y;
    this._syncCancelButton();
    // Drawn now as well as per frame: under a user pause update() does not run (S5).
    this._drawRallyOverlay();
    this._toast('Tap the road inside the ring to rally the squad');
  }

  _toggleSpeed() {
    this.speed = this.speed === 1 ? 2 : 1;
    this._syncAnimSpeed();
    this._renderSpeedButton();
  }

  _renderSpeedButton() {
    document.getElementById('speed-btn').textContent = this.speed === 1 ? '⏩ 2x' : '⏸ 1x';
  }

  // ─── HUD ───────────────────────────────────────────────────────────────────

  // display none -> block restarts a CSS animation, so a pulse class left on
  // when the last level ended would replay as the next one opens.
  _resetHudPulses() {
    const layer = document.getElementById('hud-layer');
    if (!layer) return;
    layer.querySelectorAll('.life-lost-pulse, .gold-gain-pulse, .cd-tick').forEach((el) => {
      el.classList.remove('life-lost-pulse', 'gold-gain-pulse', 'cd-tick');
    });
  }

  _updateHUD() {
    document.getElementById('stat-lives').textContent = this.economy.lives;
    document.getElementById('stat-gold').textContent  = this.economy.gold;
    document.getElementById('stat-wave').textContent  = `${this.waveMgr.currentWave}/${this.waveMgr.waves.length}`;
    document.getElementById('stat-kills').textContent = this.kills;
    // Runs on every economy:update, so the dimming tracks gold as it moves.
    const gold = this.economy.gold;
    document.querySelectorAll('.tower-btn').forEach(btn => {
      const cost = TOWER_DEFS[btn.dataset.type] ? this._towerCost(btn.dataset.type) : Infinity;
      btn.style.opacity = gold >= cost ? '1' : '0.4';
      // The markup carries list prices; the discount depends on the save. Written
      // only on change: a node replaced under a press can swallow its click.
      const label = btn.querySelector('.t-cost');
      if (label && label.textContent !== `${cost}g`) label.textContent = `${cost}g`;
    });
    this._refreshRadial();
  }

  // State changes only: the preview rebuild is DOM-heavy, so the per-frame
  // countdown path calls _renderWaveButton alone.
  _updateWaveButton() {
    this._renderWaveButton();
    this._refreshWavePreview();
  }

  // Runs every frame, so it writes only what changed since the last render.
  // The cache starts empty, which makes the first render set or clear every
  // field — including the ring residue the shutdown clone carries over.
  _renderWaveButton() {
    const btn = document.getElementById('wave-btn');
    if (!btn) return;
    const wm = this.waveMgr;
    const { label, disabled, ring } = waveButtonView({
      done: wm.done,
      spawning: wm.active && wm.hasQueuedEnemies,
      currentWave: wm.currentWave,
      countdown: this._countdown,
      bonus: this._countdownBonus(),
      warnMs: WAVE_COUNTDOWN.warnSec * 1000,
    });
    const q = WAVE_COUNTDOWN.ringQuantum;
    const next = {
      label, disabled,
      ring: !!ring,
      warn: !!ring?.warn,
      secs: ring ? ring.secs : null,
      cd: ring ? Math.round(ring.frac / q) : null,
    };
    const prev = this._waveBtnCache ?? {};
    // Text is rewritten on a ring toggle too: fitLabels observes text, not
    // class, and the ring changes the room the label has.
    if (next.label !== prev.label || next.ring !== prev.ring) {
      btn.textContent = label;
      btn.disabled = disabled;
    }
    if (next.ring !== prev.ring) btn.classList.toggle('cd-on', next.ring);
    if (next.warn !== prev.warn) {
      btn.classList.toggle('cd-warn', next.warn);
      if (!next.warn) btn.classList.remove('cd-tick');
    }
    if (next.secs !== prev.secs) {
      if (next.secs === null) btn.removeAttribute('data-secs');
      else btn.dataset.secs = String(next.secs);
      if (next.warn && prev.secs != null && this.game.registry.get('ambientMotion') !== false) {
        pulseClass(btn, 'cd-tick');
      }
    }
    if (next.cd !== prev.cd) {
      if (next.cd === null) btn.style.removeProperty('--cd');
      else btn.style.setProperty('--cd', (next.cd * q).toFixed(3));
    }
    this._waveBtnCache = next;
  }

  // The popover always describes the wave the button would send, so the two
  // never disagree — including during a countdown, where the button
  // reads "Send Wave N+1". waveMgr.currentWave is the 0-based index of the
  // next wave to spawn (spawnWave reads it, then increments).
  _refreshWavePreview() {
    if (!this._wavePreview) return;
    if (this.waveMgr.done) { this._wavePreview.setWave(null); return; }
    this._wavePreview.setWave(summarizeWave(this.mapId, this.waveMgr.currentWave));
  }

  _killReward(reward) {
    return Math.round(reward * this.killGoldMult * this.rewardMult);
  }

  // ─── Game end ──────────────────────────────────────────────────────────────

  _onVictory() {
    // A leak that ends the game earlier in the same frame wins the tie: the base fell.
    if (this.won || this.over) return;
    const am = this.game.registry.get('audio');
    if (am) am.playSfx('victory');
    this.won = true;
    this._closeRadial();
    // Before the epilogue: an armed aim/build mode must not survive under the story dialog.
    this._onUiCancel();
    this._syncCancelButton();
    this._commitStats(true);
    const map   = MAPS[this.mapId];
    const stars = starsFor(this.economy.lives, map.startLives);
    this._runStars = stars;
    this.saveMgr.setStars(this.mapId, stars);
    // Written before the epilogue, like the stars, so closing the tab mid-dialog keeps it.
    this._newBest = this.saveMgr.recordRun(this.mapId, {
      livesLost: livesLostFor(this._startLives, this.economy.lives),
      timeMs: this._runMs,
    }).newBest;
    const isFinal = this.mapId === MAPS.length - 1;
    const seqId   = victorySequenceId(map.storyKey, isFinal);
    if (STORY_SEQUENCES[seqId] && !this.saveMgr.hasSeenBeat(seqId)) {
      this._storyDialog.play(seqId, () => {
        this.saveMgr.markBeatSeen(seqId);
        this._showResults('victory');
      });
    } else {
      this._showResults('victory');
    }
  }

  _onDefeat() {
    if (this.over) return;
    const am = this.game.registry.get('audio');
    if (am) am.playSfx('defeat');
    this.over = true;
    // No frame renders the button after this, so a running countdown would stay
    // frozen behind the results, still offering "Send Wave N (+Xg)".
    this._countdown.cancel();
    this._renderWaveButton();
    const waveBtn = document.getElementById('wave-btn');
    if (waveBtn) waveBtn.disabled = true;
    this._closeRadial();
    this._onUiCancel();
    this._syncCancelButton();
    this._commitStats(false);
    this._showResults('defeat');
  }

  _showResults(result) {
    document.getElementById('exit-btn').classList.add('disabled');
    document.getElementById('pause-btn').classList.add('disabled');
    // Nothing from the level may float over or under the results (Claude's call 25).
    this._hideTowerTooltip();
    this.inspector?.dismiss();
    this.inspector?.hidePeek();
    this._wavePreview?.hide();
    const win = result === 'victory';
    const model = resultsModel({
      result,
      mapId: this.mapId,
      lives: this.economy.lives,
      startLives: this._startLives,
      stars: win ? this._runStars : 0,
      kills: this.kills,
      goldEarned: this.economy.earned,
      timeMs: this._runMs,
      wave: this.waveMgr.currentWave,
      waveCount: this.waveMgr.waves.length,
      newBest: win ? this._newBest : null,
    }, { lines: this._resultLines });
    this._results.open(model, (id) => this._onResultsAction(id));
  }

  _onResultsAction(id) {
    if (id === 'next') this._returnToMap({ next: true });
    else if (id === 'map') this._returnToMap();
    else if (id === 'retry') this._retry();
  }

  _commitStats(isVictory) {
    const s = this.saveMgr.getStats();
    this.saveMgr.setStats({
      kills:       s.kills + this.kills,
      gamesPlayed: s.gamesPlayed + 1,
      victories:   s.victories + (isVictory ? 1 : 0),
      defeats:     s.defeats + (isVictory ? 0 : 1),
      bestWave:    Math.max(s.bestWave, this.waveMgr.currentWave),
    });
  }

  _toast(msg) {
    const el = document.createElement('div');
    // .game-toast positions over the map (CSS --map-* vars), not the rails.
    el.className = 'game-toast';
    el.textContent = msg;
    document.getElementById('game').appendChild(el);
    setTimeout(() => el.remove(), 1500);
  }

  // ─── Rendering ─────────────────────────────────────────────────────────────

  _renderStaticLayers(map) {
    const g = this._staticLayers;
    g.clear();

    // Spec §4 depth order within the static layer (draw order = visual stacking):
    // blockers (bottom) → platforms → path (top).

    // Blockers key off path BENDS and renderPath samples the curve internally,
    // so both take the raw waypoints. (Enemy movement uses the dense pathMgr.path.)
    // Blockers at every interior waypoint
    const placements = computeBlockerPlacements(this.pathMgr.waypoints, map.blockerVocab, map.blockerSeed);
    for (const p of placements) {
      const type = BLOCKER_TYPES[p.type];
      if (!type) continue;
      const tint = type.defaultTint(map.id);
      type.draw(g, p.x, p.y, p.scale, tint);
    }

    // Explicit per-map blockers at fixed normalized positions — pinch-point
    // mounds that channel the single path on open terrain. Same vocab as the
    // auto-placements, but hand-authored coords ({ type, x, y, scale? }).
    for (const b of map.blockers ?? []) {
      const type = BLOCKER_TYPES[b.type];
      if (!type) continue;
      type.draw(g, b.x * WORLD_WIDTH, b.y * WORLD_HEIGHT, b.scale ?? 1, type.defaultTint(map.id));
    }

    // Platforms
    if (roadRendererFor(map) === 'painted') renderPadMarkers(g, this.pathMgr.buildZones);
    else renderPlatforms(g, this.pathMgr.buildZones, map.id);

    // Path on top so it sits above platforms/blockers per spec §4.
    // The procedural road is a baked texture at ROAD_DEPTH, not part of this layer.
    if (roadRendererFor(map) === 'legacy') renderPath(g, this.pathMgr.waypoints, map.pathRenderStyle);

    // Redrawing the surface does nothing visible until it is baked into the texture.
    this._staticBake?.rebake();
  }

  // Procedural maps get a baked road image + animated endpoints; legacy maps keep
  // the static IN/OUT labels. The texture is keyed per map and survives shutdown,
  // so a replay reuses it (bakeRoad short-circuits) instead of repainting.
  _setupRoad(map) {
    if (roadRendererFor(map) === 'painted') return;
    const p = this.pathMgr.path;
    if (roadRendererFor(map) === 'legacy') {
      addText(this, p[0].x, p[0].y, 'IN',  { fontSize: '10px', color: '#fff', fontFamily: FONTS.body, fontStyle: 'bold' }).setOrigin(0.5).setDepth(1);
      addText(this, p[p.length-1].x, p[p.length-1].y, 'OUT', { fontSize: '10px', color: '#fff', fontFamily: FONTS.body, fontStyle: 'bold' }).setOrigin(0.5).setDepth(1);
      return;
    }
    // The key carries k: bakeRoad reuses an existing key, so a k=1 texture must
    // never be served at k=2.
    const k = getRenderScale();
    const roadKey = `road_map_${map.id}@${k}`;
    // Only the current map's road is ever drawn; replays still reuse it.
    evictOtherRoads(this.textures, roadKey);
    const key = bakeRoad(this, {
      key: roadKey, resolution: k, waypoints: this.pathMgr.waypoints,
      styleKey: map.pathRenderStyle, seed: map.blockerSeed, width: WORLD_WIDTH, height: WORLD_HEIGHT,
    });
    this._roadImage = this.add.image(WORLD_WIDTH / 2, WORLD_HEIGHT / 2, key).setDisplaySize(WORLD_WIDTH, WORLD_HEIGHT).setDepth(ROAD_DEPTH);
    this._endpoints = new PathEndpoints(this, {
      start: p[0], end: p[p.length - 1], family: ROAD_STYLES[map.pathRenderStyle].family,
    });
  }

  _teardownRoad() {
    this._endpoints?.destroy();
    this._endpoints = null;
    this._roadImage?.destroy();
    this._roadImage = null;
  }

  // The pads are baked into the one-shot static layer, so an occupancy change
  // is invisible until the layer is repainted. _renderStaticLayers clears
  // first, so repeated calls do not accumulate draws.
  _repaintStaticLayers() {
    if (!this._staticLayers) return;
    this._renderStaticLayers(MAPS[this.mapId]);
  }

  _drawPath() {
    // The path itself is drawn in _renderStaticLayers. Only legacy-road maps get the
    // per-frame IN/OUT dots; procedural maps have a portal/beacon (depth 9) that these
    // depth-30 dots would bury.
    if (this._endpoints || roadRendererFor(MAPS[this.mapId] ?? {}) === 'painted') return;
    const p = this.pathMgr.path;
    this.gfx.fillStyle(0x27ae60, 1); this.gfx.fillCircle(p[0].x, p[0].y, 13);
    this.gfx.fillStyle(0xc0392b, 1); this.gfx.fillCircle(p[p.length-1].x, p[p.length-1].y, 13);
  }

  // Painted pads already read as pads, so the cue is a light on the deck, flattened to
  // lie on it: a slow glow when idle, a rim when a tower is being placed.
  _drawPaintedPadCue(zone, slot, canAfford, reducedMotion) {
    const { rim, deck } = PAINTED_PAD;
    if (this.selectedType) {
      this.gfx.lineStyle(2.5, canAfford ? 0xffd700 : 0x884444, 1);
      this.gfx.strokeEllipse(zone.cx, zone.cy + rim.dy, rim.width, rim.height);
      return;
    }
    const a = reducedMotion ? PAD_GLOW.staticAlpha : padGlowAlpha(this._fxTime, slot * PAD_GLOW.slotPhase, PAD_GLOW);
    this._padGlow.fillStyle(PAD_GLOW.color, a * deck.alpha);
    this._padGlow.fillEllipse(zone.cx, zone.cy + deck.dy, deck.width, deck.height);
  }

  _drawZones() {
    const canAfford = this.selectedType && this.economy.gold >= this._towerCost(this.selectedType);
    const zones = this.placementManager.getZones();
    const glow = this._padGlow;
    glow.clear();
    const reducedMotion = this.game.registry.get('ambientMotion') === false;
    const painted = roadRendererFor(MAPS[this.mapId] ?? {}) === 'painted';
    for (let slot = 0; slot < zones.length; slot++) {
      const zone = zones[slot];
      if (zone.occupied) continue;
      if (painted) { this._drawPaintedPadCue(zone, slot, canAfford, reducedMotion); continue; }
      const color = this.selectedType ? (canAfford ? 0xffd700 : 0x884444) : 0x444444;
      const alpha = this.selectedType ? 1 : 0.3;
      this.gfx.lineStyle(this.selectedType ? 2 : 1, color, alpha);
      this.gfx.strokeCircle(zone.cx, zone.cy, zone.radius);
      if (this.selectedType && canAfford) {
        this.gfx.fillStyle(0xffd700, 0.07); this.gfx.fillCircle(zone.cx, zone.cy, zone.radius);
      }
      if (!this.selectedType) {
        // Idle glow invites building; static when ambient motion is off.
        const a = reducedMotion
          ? PAD_GLOW.staticAlpha
          : padGlowAlpha(this._fxTime, slot * PAD_GLOW.slotPhase, PAD_GLOW);
        glow.fillStyle(PAD_GLOW.color, a);
        glow.fillCircle(zone.cx, zone.cy, zone.radius);
        // Beacon: halo, dark socket, lit core. Steady (no blink) under reduced motion.
        const bx = zone.cx + PAD_BEACON.offset.x;
        const by = zone.cy + PAD_BEACON.offset.y;
        const { halo, outline } = PAD_BEACON;
        glow.fillStyle(PAD_BEACON.color, reducedMotion ? halo.staticAlpha : halo.alpha * beaconLevel(this._fxTime, slot, PAD_BEACON));
        glow.fillCircle(bx, by, halo.radius);
        glow.fillStyle(outline.color, 1);
        glow.fillCircle(bx, by, PAD_BEACON.radius + outline.width);
        glow.fillStyle(PAD_BEACON.color, reducedMotion ? PAD_BEACON.staticAlpha : beaconAlpha(this._fxTime, slot, PAD_BEACON));
        glow.fillCircle(bx, by, PAD_BEACON.radius);
      }
    }

    // Build-time range preview: a single ring at the cursor (snapping to the
    // nearest free slot when close) showing the coverage the tower would have.
    if (this.selectedType && !this.repositionMode) {
      const def    = TOWER_DEFS[this.selectedType];
      const radius = previewRange(def.range, this._towerRangeMult);
      // getNearestSlot returns { slotIndex, x, y } — note x/y, not the slot's cx/cy.
      const slot   = this.placementManager.getNearestSlot(
        this._buildCursorX, this._buildCursorY, BUILD_SNAP_RADIUS, true,
      );
      const cx = slot ? slot.x : this._buildCursorX;
      const cy = slot ? slot.y : this._buildCursorY;
      const valid = canAfford && !!slot;

      if (valid) {
        this.gfx.lineStyle(2, 0xffd700, 0.5);
        this.gfx.strokeCircle(cx, cy, radius);
        this.gfx.fillStyle(0xffd700, 0.07);
        this.gfx.fillCircle(cx, cy, radius);
      } else {
        this.gfx.lineStyle(2, 0x884444, 0.4);
        this.gfx.strokeCircle(cx, cy, radius);
      }
    }
  }

  _drawSelectionRing() {
    // The ring stays on the pad or tower even when a clamped radial slides off it.
    const t = this.selectedTower ?? this._buildSlot;
    if (!t) return;
    const pulse = this.game.registry.get('ambientMotion') === false
      ? 1
      : 0.5 + 0.5 * Math.sin(this._fxTime * SELECTION_RING.pulse * Math.PI * 2);
    const lo = SELECTION_RING.alpha[0];
    const hi = SELECTION_RING.alpha[1];
    this.gfx.lineStyle(SELECTION_RING.width, SELECTION_RING.color, lo + (hi - lo) * pulse);
    this.gfx.strokeCircle(t.x, t.y, SELECTION_RING.radius);
  }

  _drawReticle() {
    if (!this.aimMode) return;
    const x = this._buildCursorX;
    const y = this._buildCursorY;
    const r = this.hero.def.abilities[this._aimSlot]?.radius ?? RETICLE.radius;
    const spin = this.game.registry.get('ambientMotion') === false ? 0 : this._fxTime * RETICLE.spin;
    this.gfx.lineStyle(RETICLE.lineWidth, RETICLE.color, 1);
    this.gfx.strokeCircle(x, y, r);
    for (let i = 0; i < RETICLE.ticks; i++) {
      const ang = spin + (i * Math.PI * 2) / RETICLE.ticks;
      const c = Math.cos(ang), s = Math.sin(ang);
      const r0 = r + RETICLE.tickInner, r1 = r0 + RETICLE.tickLength;
      this.gfx.lineBetween(x + c * r0, y + s * r0, x + c * r1, y + s * r1);
    }
  }

  _drawParticles() {
    for (const p of this.particles) {
      this.gfx.lineStyle(2, p.color, p.alpha);
      this.gfx.strokeCircle(p.x, p.y, p.radius);
    }
    for (const b of this.bolts) {
      this.gfx.lineStyle(2, b.color, b.life / b.maxLife);
      this.gfx.lineBetween(b.x1, b.y1, b.x2, b.y2);
    }
  }

  // Draws both modes' ghosts. Rally: range ring plus a ghost flag at the snapped
  // road point, OK colour when valid, bad when out of range, and un-snapped at the
  // cursor when off the road (S2). The ring turns bad too when the ghost is on the
  // road but past it, so the ring itself says what is wrong (ruling 15).
  // Move: the barracks' range ring at the free pad a tap would land on, bad at the
  // cursor when none is in reach, and bad on the barracks itself when the cursor is
  // within TAP_TOWER_RADIUS of it (that tap cancels). Rally wins if both flags are somehow set.
  // Bad marks (halo included) draw at badAlpha, full: at ghostAlpha the red blends into warm maps.
  _drawRallyOverlay() {
    const g = this._rallyOverlayGfx;
    if (!g) return;
    g.clear();
    const x = this._buildCursorX;
    const y = this._buildCursorY;
    const b = this.rallyBarracks;
    if (this.rallyMode && b) {
      const t = this._rallyTarget(x, y);
      const ringBad = t.onRoad && !t.inRange;
      const ringAlpha = ringBad ? RALLY_FLAG.badAlpha : RALLY_FLAG.ghostAlpha;
      g.lineStyle(RALLY_FLAG.lineWidth + 2 * RALLY_FLAG.haloPx, RALLY_HALO, ringAlpha);
      g.strokeCircle(b.x, b.y, b.range);
      g.lineStyle(RALLY_FLAG.lineWidth, ringBad ? RALLY_BAD : RALLY_OK, ringAlpha);
      g.strokeCircle(b.x, b.y, b.range);
      this._drawFlag(g, t.onRoad ? t.point : { x, y }, t.valid ? RALLY_OK : RALLY_BAD,
        t.valid ? RALLY_FLAG.ghostAlpha : RALLY_FLAG.badAlpha);
      return;
    }
    const mover = this.repositioningBarracks;
    if (this.repositionMode && mover) {
      // The same two checks _repositionTo makes, in the same order, so the ring never lies about
      // where a tap lands: near the barracks it cancels (ring stays on it), else the snapped pad.
      const cancels = Math.hypot(mover.x - x, mover.y - y) < TAP_TOWER_RADIUS;
      const slot = cancels ? null : this.placementManager.getNearestSlot(x, y, REPOSITION_SNAP_RADIUS, true);
      const cx = cancels ? mover.x : slot ? slot.x : x;
      const cy = cancels ? mover.y : slot ? slot.y : y;
      const ringAlpha = slot ? RALLY_FLAG.ghostAlpha : RALLY_FLAG.badAlpha;
      g.lineStyle(RALLY_FLAG.lineWidth + 2 * RALLY_FLAG.haloPx, RALLY_HALO, ringAlpha);
      g.strokeCircle(cx, cy, mover.range);
      g.lineStyle(RALLY_FLAG.lineWidth, slot ? RALLY_OK : RALLY_BAD, ringAlpha);
      g.strokeCircle(cx, cy, mover.range);
    }
  }

  // Derived from barracks state every frame (S10), so a sold barracks leaves
  // nothing behind. The fade runs on the speed-scaled frame time, not _runMs,
  // which stands still until wave 1 is sent.
  _drawRallyRoutes(dtMs) {
    const g = this._rallyRouteGfx;
    if (!g) return;
    g.clear();
    const path = this.pathMgr.getPathPoints();
    const reducedMotion = this.game.registry.get('ambientMotion') === false;
    for (const b of this.placementManager.getTowers()) {
      const flag = b.rallyFlag;
      if (b.type !== 'barracks' || !flag) continue;
      const target = b.soldierPathProgress;
      const at = pointAtProgress(path, target);
      const walkers = b.soldiers.filter(s => isMarching(s, target));
      // S11: "arrived" is every live soldier at the flag.
      const next = stepFlagFade(flag, { arrived: walkers.length === 0, dtMs, fadeMs: RALLY_FLAG.fadeMs, reducedMotion });
      b.rallyFlag = next;
      if (!next) continue;
      if (walkers.length > 0) {
        // From the soldier farthest from the flag, so the route shows the whole remaining walk.
        const from = walkers.reduce((p, s) => (Math.abs(s.pathProgress - target) > Math.abs(p - target) ? s.pathProgress : p), target);
        const route = routeDots(path, from, target, RALLY_FLAG.routeDotSpacingPx);
        // Every halo before any colour, so no outline covers a neighbouring mark.
        g.fillStyle(RALLY_HALO, RALLY_FLAG.ghostAlpha);
        for (const d of route) g.fillCircle(d.x, d.y, RALLY_FLAG.routeDotRadius + RALLY_FLAG.haloPx);
        this._drawFlagHalo(g, at, 1);
        g.fillStyle(RALLY_OK, RALLY_FLAG.ghostAlpha);
        for (const d of route) g.fillCircle(d.x, d.y, RALLY_FLAG.routeDotRadius);
        this._drawFlagMarks(g, at, RALLY_OK, 1);
      } else {
        this._drawFlag(g, at, RALLY_OK, next.fadeLeftMs / RALLY_FLAG.fadeMs);
      }
    }
  }

  // A pole standing on the road point with a pennant at its top, on its halo.
  _drawFlag(g, pt, colour, alpha) {
    this._drawFlagHalo(g, pt, alpha);
    this._drawFlagMarks(g, pt, colour, alpha);
  }

  // The dark outline under a flag: haloPx clear of the pole and pennant all round.
  _drawFlagHalo(g, { x, y }, alpha) {
    const d = RALLY_FLAG.haloPx;
    const top = y - RALLY_FLAG.poleHeight;
    g.lineStyle(RALLY_FLAG.lineWidth + 2 * d, RALLY_HALO, alpha);
    g.lineBetween(x, y + d, x, top - d);
    const [a, b, c] = growTriangle(pennantCorners(x, top, RALLY_FLAG.pennant), d);
    g.fillStyle(RALLY_HALO, alpha);
    g.fillTriangle(a.x, a.y, b.x, b.y, c.x, c.y);
  }

  _drawFlagMarks(g, { x, y }, colour, alpha) {
    const top = y - RALLY_FLAG.poleHeight;
    const [a, b, c] = pennantCorners(x, top, RALLY_FLAG.pennant);
    g.lineStyle(RALLY_FLAG.lineWidth, colour, alpha);
    g.lineBetween(x, y, x, top);
    g.fillStyle(colour, alpha);
    g.fillTriangle(a.x, a.y, b.x, b.y, c.x, c.y);
  }

  // ─── Tier looks (#49) ──────────────────────────────────────────────────────

  // Outside _updateTowers' fireRate loop so the barracks animates too (E26).
  _updateTowerLooks() {
    const reducedMotion = this.game.registry.get('ambientMotion') === false;
    for (const t of this.placementManager.getTowers()) t.updateLook(this._fxTime, reducedMotion);
  }

  // Also called from the board-change handlers: update() stops under a user
  // pause but the scene still renders, so a paused upgrade or sale shows at once.
  _drawTierRings() {
    const g = this._tierRingGfx;
    g.clear();
    const reducedMotion = this.game.registry.get('ambientMotion') === false;
    const { rx, ry, spin } = TIER_RING;
    for (const t of this.placementManager.getTowers()) {
      const pose = tierRingPose(t, this._fxTime, reducedMotion);
      if (!pose) continue;
      // On the foot, not the pad centre: the same point the pips measure from (R6).
      const cx = t.x, cy = t.y + t.footY();
      if (pose.ring === 'solid') {
        g.lineStyle(TIER_RING.lineWidth, towerAccent(t.type), pose.alpha);
        g.strokeEllipse(cx, cy, 2 * rx * pose.k, 2 * ry * pose.k);
        continue;
      }
      g.lineStyle(TIER_RING.lineWidth, towerAccent(t.type), TIER_RING.alpha);
      const dashes = ellipseDashes({ cx, cy, rx, ry, dashes: spin.dashes, duty: spin.duty, phase: pose.phase });
      for (const points of dashes) g.strokePoints(points, false);
    }
  }

  // ringPhase is whichever value the ring animates (breath k for A, lap phase
  // for B), so a reduced-motion frame repeats it exactly (R19).
  _lookCapture() {
    const reducedMotion = this.game.registry.get('ambientMotion') === false;
    const towers = this.placementManager.getTowers();
    return {
      towers: towers.map(t => {
        const pose = tierRingPose(t, this._fxTime, reducedMotion);
        const ringPhase = pose ? (pose.ring === 'solid' ? pose.k : pose.phase) : null;
        return { ...t.lookSnapshot(), ring: pose?.ring ?? null, ringPhase };
      }),
      soldiers: towers.filter(t => t.type === 'barracks').flatMap(b => b.soldiers.map(s => s.lookSnapshot())),
    };
  }

  _redrawZones() {
    // Placeholder — redrawn every frame in update()
  }
}

