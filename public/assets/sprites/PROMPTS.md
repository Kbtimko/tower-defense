# Entity Sprite Art — Prompts & Pipeline (FLUX.1 [schnell])

Deferred-asset pipeline for backlog #8 sub-projects (b) enemies, (c) towers,
(d) heroes/soldiers/sentries. Mirrors `public/assets/overworld/PROMPTS.md` and
`public/assets/audio/PROMPTS.md`: the rendering infrastructure (sub-project (a)) is
already wired with a Graphics fallback, so dropping a PNG + adding one manifest
entry lights an entity up with no code change.

> **Model:** these prompts target **FLUX.1 [schnell]**, run locally in
> **Draw Things** through its HTTP API (`npm run art`). FLUX reads natural
> prose, so each prompt is a descriptive noun phrase that slots into the shared
> anchor below; settings are in the next section. Animation frames are derived
> from one reference image per entity (see the pipeline notes below).

## Recommended settings (FLUX.1 [schnell])

- **Resolution:** 1024×1024, downscaled to the target frame size.
- **Steps:** 4 · **CFG:** 0 · **Sampler:** Euler a.
- FLUX at CFG 0 ignores negative prompts and reads `(...:1.2)` weighting as
  literal text, so every exclusion lives in the positive anchor below.
- **Seed:** one seed per job keeps a set cohesive; re-roll by changing it.

## Shared style anchor (the `{subject}` slot takes each entity's prompt)

```
high-angle top-down game sprite of {subject}, sci-fi tower defense, painterly
vector shading, bold readable silhouette, lit from the upper left with a rim
light, single subject centered, plain flat mid-grey background, no ground
shadow, no outline, no text, no lettering
```

## Shared negative prompt (inert under FLUX at CFG 0; kept for an SDXL fallback)

```
photo, photorealistic, realistic skin, busy background, scenery, multiple
subjects, text, watermark, signature, logo, frame, border, drop shadow,
ground shadow, motion blur, blurry, lowres, jpeg artifacts, cropped, cut off,
extra limbs, deformed, side view, front portrait view
```

## How to add art (per entity, per state)

1. Produce a transparent PNG. For an animation, lay frames out left-to-right in
   a single row (a spritesheet); for a static look, a single frame is fine.
2. Save the ORIGINAL under `assets-src/sprites/<category>/<type>_<state>.png`,
   e.g. `assets-src/sprites/enemies/drone_move.png`, then run
   `python3 scripts/art/normalize.py`. It writes the shipped copy (outline,
   tone, rim light) to `public/assets/sprites/...`. Only `public/` ships, so a
   sheet that was never normalized is missing from the production build (see
   the note at the end). The `path` in the manifest stays the site-root-relative
   URL (`assets/sprites/...`), not the on-disk path.
3. Add an entry to `src/data/sprites.js` `SPRITE_MANIFEST`:
   ```js
   {
     category: 'enemy', type: 'drone',
     scale: 1, anchor: { x: 0.5, y: 0.5 }, baseFacing: 'right',
     states: {
       move:  { path: 'assets/sprites/enemies/drone_move.png',
                frameWidth: 48, frameHeight: 48, frames: 6, frameRate: 10 },
       death: { path: 'assets/sprites/enemies/drone_death.png',
                frameWidth: 48, frameHeight: 48, frames: 5, frameRate: 12 },
     },
   }
   ```
   - `frames: 1` (or omitted) → loaded as a single image (no animation).
   - Looping states: `idle`, `move`. One-shot states: `attack`, `death`.
   - **One-shot states (`attack`/`death`) MUST be multi-frame (`frames > 1`).**
     A single-frame one-shot has no `animationcomplete` event, so the renderer
     would never revert it to the looping default — it would stay stuck on that
     frame. Use a looping state for any single-frame art.
   - The texture key is derived as `sprite-<category>-<type>-<state>` — never set it.

### Tier variants

A tier-variant prompt is a bullet named `<type>.<variant>` (e.g. `archer.t4a`) in
the Towers section below. A job lists it as `{ "kind": "sprite", "entity":
"tower_archer", "variant": "t4a" }`; add `"init": "base"` (and optionally a
`strength`, default 0.45) to generate it img2img from the base tower's reference
so it reads as an upgrade of the same emplacement. `npm run art:apply` builds
the variant sheets and writes the declaration to `src/data/spriteVariants.js`.
See `scripts/art/README.md`.

## Texture-key / state conventions

- Categories: `enemy`, `tower`, `hero`, `soldier`, `sentry`.
- States used by the wiring today: `idle`, `move`, `attack` (and `death`,
  reserved — see "Death animations" below).
- `baseFacing` is the direction the art faces at rest (`'right'` default); the
  renderer mirrors via `flipX` to face travel/target direction. **Author all
  sprites facing RIGHT** so `flipX` reads correctly.
- Recommended frame size: size art so the on-screen footprint matches the
  current `def.radius` (enemies) / ~18px disc (towers) at `scale: 1`; adjust
  `scale` to fit.

---

## Consistency pipeline (the hard part — read before doing animations)

A raw txt2img run gives you N different creatures across N frames. Two ways to
stop that; **this repo uses the second.**

### What we actually do (implemented, reproducible)

Never have more than one creature. Generate a single on-model reference per
entity, then derive every frame from it by transform, so identity drift is
impossible **by construction** rather than merely constrained.

```
npm run art -- --kind sprite                  # 1 reference per entity -> .art-cache/
python3 scripts/build-sprite-sheets.py --all  # cutout -> mirror -> move + death sheets (assets-src/)
python3 scripts/art/normalize.py              # outline + tone -> public/; prints new `ground` metrics
npm run assets                                # confirm sizes match the manifest
```

1. **Reference.** `--kind sprite` reads the per-entity prompts below and writes
   one 1024×1024 frame per entity into a gitignored `.art-cache/sprites/`.
   Re-roll with `--seed` until one is on-model; only the reference is judged.
2. **Cut alpha.** `rembg` with **`isnet-general-use`** — that model excludes the
   ground shadow the generator draws despite being told not to. `u2net` keeps
   it as a translucent grey blob welded to the feet.
3. **Mirror.** The generator renders these creatures facing **left** whatever
   the prompt says, so the compositor flips to face right by default.
4. **Derive frames.** `move` is a squash-and-stretch bob with a counter-phased
   rock (flyers hover, no rock). `death` collapses — sink, flatten, tip — then
   crumbles under an eased coherent value-noise dissolve with a burning rim in
   the entity's emissive tint.
5. **Register.** One `SPRITE_MANIFEST` entry per entity; the texture key is
   derived, never set.

**The trade, stated plainly: limbs do not articulate.** At the footprint these
sprites occupy (drone 27px, titan 66px) a leg is 1–2px and a walk cycle is
sub-pixel noise, while frame-to-frame identity drift reads as obvious flicker.
Bob and dissolve are what carry at that size. If these ever render much larger,
revisit this.

### The IP-Adapter / ControlNet route (not used here)

The textbook answer is a reference → **IP-Adapter** or a per-character **LoRA**
→ **ControlNet** for the pose, in ComfyUI. We did not take it, for two reasons:

- **Nothing for it is installed.** Draw Things has only FLUX.1 [schnell]; there
  is no SDXL checkpoint, no ControlNet, no IP-Adapter and no ComfyUI. That is
  ~15GB of downloads plus an install.
- **ControlNet-OpenPose is trained on human skeletons** and is meaningless for
  a four-legged chitin drone or a hovering wraith. The motion-driving step of
  that pipeline does not apply to these creatures; depth ControlNet would need
  a per-frame depth source we do not have.

If entity art ever needs true articulation, this is the route — but budget the
downloads and expect to hand-author poses rather than lean on OpenPose.

### Model settings

The installed model is FLUX.1 [schnell], which is what `npm run art` drives:
the settings are the FLUX ones above (4 steps, CFG 0, Euler a, 1024×1024).
FLUX at CFG 0 ignores `negative_prompt` and reads `(...:1.2)` weighting as
literal text, so the shared negative prompt is advisory only; fold exclusions
into the positive prose.

Check every generated frame for stray lettering before compositing; the
generator has a habit of rendering the game title into artwork.

---

## Needed art — per-entity prompts

Append the **shared style anchor** + **negative prompt** to each. Colors are the
in-game tints — keep the art tonally consistent so sprites match the procedural
fallback they replace.

### (b) Enemies — `public/assets/sprites/enemies/`  (faction: the Veth hive — alien biomech / chitin)

`move` (looping, ~6 frames) required; `death` (one-shot, ~5 frames, dissolve/
shatter) optional. Author facing right, moving right.

- **drone** — `Veth Drone`, hp 70, ground, tint `#33ff66`:
  ```
  small alien recon drone seen from a high angle, walking to the right, compact
  rounded hexagonal chitin carapace in dark charcoal, one large glowing
  toxic-green optic on the front, four short biomech legs, green emissive seams
  ```
- **skitter** — `Veth Skitter`, fast, ground, tint `#ff6600`:
  ```
  one single living insectoid alien creature, lean wedge-shaped body of orange
  chitin plating, six thin scuttling spider legs, low forward charging stance,
  ember-orange emissive glow, an organic bug, not a turret or a machine
  ```
- **brute** — `Veth Brute`, armored, ground, tint `#667766`:
  ```
  heavy armored alien brute, thick grey-green plated carapace, hunched bulky
  shoulders, dense exoskeleton armor, slow heavy gait, dull metallic sheen
  ```
- **colossus** — `Veth Colossus`, big & armored, ground, tint `#880044`:
  ```
  massive armored alien beast, layered dark-magenta chitin plates, hulking
  quadruped, segmented spine ridge, crimson bio-luminescent seams, imposing
  ```
- **phantom** — `Veth Phantom`, flying, fast, tint `#9b59b6`:
  ```
  one single flying alien creature seen from above at a high angle, gliding to
  the right, broad solid manta-ray wing membrane of dark violet chitin with a
  thick central body, a bright glowing violet core and glowing violet wing
  edges, short trailing tendrils, airborne with nothing touching the ground,
  wide bold silhouette
  ```
- **titan** — `Veth Titan` (boss), huge & armored, tint `#e74c3c`:
  ```
  colossal four-legged alien boss beast seen from above at a high angle, walking
  to the right, long broad body of layered dark chitin armor plates with glowing
  red seams, a jagged crown of spines along its back, a heavy head pointing right
  with several glowing red eyes, low wide stance, hive overlord
  ```
- **overmind** — `Veth Overmind` (final boss), hive queen, tint `#b06cff`. Shipped art is `scripts/blender/overmind.py`:
  ```
  towering alien hive queen seen from above at a high angle, tall fan crown of
  golden spines, violet chitin under heavy pale armour plates, a glowing yellow
  core in her chest, two long scythe arms, six dark legs, swollen brood sac
  ```
- **mender** — `Veth Mender`, support healer, ground, tint `#6effaa`:
  ```
  hunched alien support creature, pale green chitin, swollen translucent sacs
  along its back glowing mint-green, slender feeding tendrils, calm low gait
  ```

### (c) Towers — `assets/sprites/towers/`

`idle` (looping or static) + `attack` (one-shot, ~4–5 frames: the firing beat).
Towers are static emplacements viewed top-down 3/4 — author the muzzle/business
end facing right.

- **archer** — `#ffb000` amber: `an automated crossbow ballista turret on a compact round base, tall upright swivel mount, cool steel and teal armor plates, glowing amber accent lights along the bow arms, taut bowstring`
- **archer.t2** — `#ffb000` amber: `an automated crossbow ballista turret on a compact round base, a reinforced swivel mount with extra armor plates, a larger bow with metal-capped limbs, cool steel and teal armor plates, two rows of glowing amber accent lights`
- **archer.t3** — `#ffb000` amber: `a heavy automated crossbow ballista turret on a compact round base, a thick armored swivel mount, a large heavy bow with a glowing amber power core at its center, cool steel and teal armor plates, bright glowing amber accent lights along the bow arms`
- **archer.t4a** — `#ffb000` amber: `a heavy automated twin crossbow ballista turret on a compact round base, two stacked bow arms on one thick armored swivel mount with two bolts loaded, a glowing amber power core, cool steel and teal armor plates, bright glowing amber accent lights`
- **archer.t4b** — `#ffb000` amber: `a heavy automated long-range crossbow turret on a compact round base, one long-limbed bow on an extended rail with a scope lens, tall and slim, a glowing amber power core, cool steel and teal armor, bright glowing amber accent lights`
- **mage** — `#dd00ff` violet: `an arcane energy spire turret on a compact round base, floating violet crystal orb above steel prongs, glowing violet runic rings, cool steel and teal hull`
- **mage.t2** — `#dd00ff` violet: `an arcane energy spire turret on a compact round base, a larger floating violet crystal orb above reinforced steel prongs, two glowing violet runic rings, extra armor plates on a cool steel and teal hull`
- **mage.t3** — `#dd00ff` violet: `a heavy arcane energy spire turret on a compact round base, a large blazing violet crystal orb above tall armored steel prongs, three glowing violet runic rings orbiting the orb, thick cool steel and teal hull`
- **mage.t4a** — `#dd00ff` violet: `a heavy arcane energy spire turret on a compact round base, a large crackling violet orb arcing lightning to three floating conductor prongs, glowing violet runic rings, thick cool steel and teal hull`
- **mage.t4b** — `#dd00ff` violet: `a heavy arcane frost spire turret on a compact round base, a large violet orb sheathed in pale lilac-white ice shards, frosted armored steel prongs, glowing violet runic rings, thick cool steel and teal hull`
- **cannon** — `#ff7a2f` ember: `a heavy artillery cannon turret on a compact round base, stubby thick barrel with a glowing ember-orange muzzle and vents, riveted cool steel and teal armor plating, recoil mount`
- **cannon.t2** — `#ff7a2f` ember: `a heavy artillery cannon turret on a compact round base, a longer reinforced barrel with a glowing ember-orange muzzle and twin vents, extra riveted cool steel and teal armor plating, recoil mount`
- **cannon.t3** — `#ff7a2f` ember: `a heavy siege cannon turret on a compact round base, a thick long barrel with a reinforced muzzle brake glowing ember-orange, glowing ember-orange heat vents along an armored housing, heavy riveted cool steel and teal plating`
- **cannon.t4a** — `#ff7a2f` ember: `a heavy mortar artillery turret on a compact round base, a tall steeply angled wide-bore barrel, a rack of three shells beside it, glowing ember-orange heat vents, heavy riveted cool steel and teal plating`
- **cannon.t4b** — `#ff7a2f` ember: `a heavy rotary autocannon turret on a compact round base, a rotating cluster of three barrels fed by an ammo belt, glowing ember-orange muzzles and heat vents, heavy riveted cool steel and teal plating`
- **ice** — `#00eeff` cyan: `a cryo frost turret on a compact round base, glowing cyan ice-crystal emitter, frosted condenser coils, dark cool steel and teal hull`
- **ice.t2** — `#00eeff` cyan: `a cryo frost turret on a compact round base, a larger glowing cyan ice-crystal emitter ringed with smaller crystal spikes, frosted condenser coils, extra armor plates on a dark cool steel and teal hull`
- **ice.t3** — `#00eeff` cyan: `a heavy cryo frost turret on a compact round base, a large cluster of glowing cyan ice crystals on an armored emitter, thick frosted condenser coils, frost-rimed armor on a dark cool steel and teal hull`
- **ice.t4a** — `#00eeff` cyan: `a massive cryo turret on a compact round base, a large glowing cyan emitter crown on thick frozen crystal pillars, a heavy frost mantle over a dark cool steel and teal hull`
- **ice.t4b** — `#00eeff` cyan: `a heavy cryo lance turret on a compact round base, a jagged faceted glowing cyan crystal lance with fracture lines and sharp shards, frost-rimed armor on a dark cool steel and teal hull`
- **sniper** — `#ff3355` red: `a long-barreled railgun sniper turret on a compact round base, slim rail with a glowing red targeting lens, cool steel and teal hull, sleek precise build`
- **sniper.t2** — `#ff3355` red: `a long-barreled railgun sniper turret on a compact round base, a longer slim rail with a glowing red targeting lens and a stabilizer fin, extra armor plates, cool steel and teal hull`
- **sniper.t3** — `#ff3355` red: `a heavy railgun sniper turret on a compact round base, a long twin-coil rail with glowing red charge coils and a large glowing red targeting lens, an armored mount, cool steel and teal hull`
- **sniper.t4a** — `#ff3355` red: `a heavy stealth railgun sniper turret on a compact round base, a sleek dark rail with a long suppressor and a glowing red lens, an armored mount, cool steel and teal hull`
- **sniper.t4b** — `#ff3355` red: `a heavy rapid-fire railgun turret on a compact round base, shorter twin rails with a drum magazine and glowing red heat vents, an armored mount, cool steel and teal hull`
- **barracks** — `#ffd34d` gold: `a small reinforced military bunker on a round base, cool steel and teal walls, a gold rally flag on top, sandbag perimeter, deployment doorway, blank unmarked walls, no signage` (static building, no `attack`)
- **barracks.t2** — `#ffd34d` gold: `a reinforced military bunker on a round base, cool steel and teal walls with extra armor plating, a gold rally flag on top, a double row of sandbags, deployment doorway, blank unmarked walls, no signage`
- **barracks.t3** — `#ffd34d` gold: `a fortified military command bunker on a round base, thick armored cool steel and teal walls, a tall gold banner and a small gold-lit watchtower on top, sandbag perimeter, reinforced deployment gate, blank unmarked walls, no signage`
- **barracks.t4a** — `#ffd34d` gold: `a fortified military bunker on a round base behind a heavy steel shield wall, a tall gold banner on top, thick armored cool steel and teal walls, blank unmarked walls, no signage`
- **barracks.t4b** — `#ffd34d` gold: `a fortified military bunker on a round base with its launch-bay doors open and a glowing gold signal beacon on top, thick armored cool steel and teal walls, blank unmarked walls, no signage`

### (d) Heroes / Soldiers / Sentries

**Replaced 2026-12-27 by Blender art** in `units/` (see `scripts/blender/README.md`). The prompts below are kept for reference only.

Heroes are small full-body unit sprites (top-down 3/4), `idle` + `move`
(looping) + `attack` (one-shot). Match each hero's armor color so they read at a
glance; keep them clearly heroic vs. the enemy chitin.

- **rael** — `Commander Rael`, generalist bruiser — `assets/sprites/heroes/`:
  ```
  human Vanguard commander, navy-blue powered armor with cyan energy trim and
  gold accents, sidearm rifle, confident heroic stance, one single standing human character, full body, not a turret, not a building, not an emplacement
  ```
- **engineer** — `Engineer Dax`, support/builder:
  ```
  combat engineer, brown utility armor with copper-orange trim, hexagonal
  hardhat helmet, tool-rig backpack, wrench-rifle, one single standing human character, full body, not a turret, not a building, not an emplacement
  ```
- **scout** — `Scout Vex`, ranged anti-air:
  ```
  agile scout-ranger, dark-green hooded cloak with bright-green trim, light
  recon armor, energy longbow, nimble crouched-ready stance, one single standing human character, full body, not a turret, not a building, not an emplacement
  ```
- **pyro** — `Pyromancer Mira`, AoE burn:
  ```
  pyromancer soldier, dark-red armor with glowing ember trim, flamethrower
  gauntlet, intense fiery presence, one single standing human character, full body, standing on plain empty ground with nothing beneath him, no platform, no pedestal, no floating objects above the head, not a turret, not a building, not an emplacement
  ```
- **soldier** — `assets/sprites/soldiers/default_*.png`, `idle` (+ `attack`),
  barracks green `#4caf50`:
  ```
  small infantry trooper, green combat fatigues and helmet, compact rifle,
  guard stance, one single standing human character, full body, standing on plain empty ground with nothing beneath him, no platform, no pedestal, no bunker, not a turret, not a building, not an emplacement
  ```
- **sentry** — `assets/sprites/sentry/default_*.png`, `idle` + `attack`,
  engineer copper `#ff9933`:
  ```
  small deployable auto-turret, copper-orange armored dome, single swivel
  blaster barrel, tripod base, blinking sensor
  ```

## Death animations

**Wired.** `GameScene._fadeOutDeadEnemy` checks `enemy.hasDeathAnimation()`: an
entity with registered `death` art plays the one-shot and is destroyed on
`animationcomplete`; everything else keeps the 300ms alpha fade. So dropping
death frames in is still just art plus a manifest entry.

Two rules that bite:

- A one-shot **must** have `frames > 1`. A single-frame one-shot never fires
  `animationcomplete`, so the entity would never be destroyed.
- Make the **last frame fully dissolved**. The sprite is visible until the
  animation ends, so a final frame with pixels left in it pops out of existence.

## Why these live under `public/`

Vite copies **only** `publicDir` (`public/`) into the production build. Art kept in a
repo-root `assets/` directory is served by the dev server but is silently **absent from
`dist/`**, so it 404s on the deployed site while working perfectly on localhost. That is
exactly what happened to the map backdrops between 2026-06 and 2026-08. Save real asset
files under `public/assets/...`; the URLs the code requests (`assets/...` /
`/assets/...`) are unchanged.
