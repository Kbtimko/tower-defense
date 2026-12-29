// Sprite-or-fallback render component for an entity Container. When the entity's
// art is registered (BootScene loaded the PNGs), it adds a child Phaser Sprite
// and drives its animations; otherwise it stays inactive and the entity keeps
// drawing its Graphics body (the fallback). No Phaser import — only touches the
// passed-in `scene`, so it is unit-testable with a plain scene stub.
import { getSpriteConfig } from '../data/sprites.js';
import { registeredStates, resolveSpriteKey, variantTextureKey } from './spriteKeys.js';
import { shadowSpec } from './grounding.js';
import { pivotOffsetY } from './tierLookMath.js';
import { VIEW_ROWS, groundAngle, headingRow, mirrorHeading, muzzleOffset, turnAngle, viewFor } from './spriteHeading.js';

// Side, down and up; a config with more directions than this is a full ring.
const VIEWS = 3;
const LOOPING = new Set(['idle', 'move']);
const SHADOW_KEY = 'fx-contact-shadow';

// One soft radial blob shared by every shadow; stretched per entity. Drawn in
// code so grounding needs no art.
function ensureShadowTexture(scene) {
  if (scene.textures.exists(SHADOW_KEY)) return;
  const size = 64;
  const tex = scene.textures.createCanvas(SHADOW_KEY, size, size);
  const ctx = tex.getContext();
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  // Flat core, short falloff: reads as a contact shadow, not a glow.
  g.addColorStop(0, 'rgba(0,0,0,1)');
  g.addColorStop(0.6, 'rgba(0,0,0,0.9)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  tex.refresh();
}

// The base manifest entry with a tier variant's overrides on top. Generated
// variant textures have no variant entry at all, so the base config stands.
function variantConfig(config, variant) {
  const v = config.variants?.[variant];
  if (!v) return config;
  return {
    ...config,
    scale:  v.scale  ?? config.scale,
    anchor: v.anchor ?? config.anchor,
    ground: v.ground ?? config.ground,
    directions:  'directions'  in v ? v.directions  : config.directions,
    ownTierSize: 'ownTierSize' in v ? v.ownTierSize : config.ownTierSize,
    muzzle:      'muzzle'      in v ? v.muzzle      : config.muzzle,
    tint:        'tint'        in v ? v.tint        : config.tint,
    states: { ...config.states, ...v.states },
  };
}

export class EntitySprite {
  constructor(container, scene, { category, type, initialState = 'idle', flying = false, variant = 't1' }) {
    this.scene    = scene;
    this.category = category;
    this.type     = type;
    this.active   = false;
    this.sprite   = null;
    this.shadow   = null;
    this.platform = null; // still image under art that stands on a shared base
    this._busy    = false; // true while a one-shot (attack/death) anim is playing
    this._landed  = false; // this swing's blow has been reported by takeBlow()
    this._down    = false; // fallen; stays off the field until revive()
    this._flashed = false;
    this._squashX = 1;
    this._squashY = 1;
    this._baseTint = null; // status colour the sprite returns to after a flash
    this._tierScale = 1;
    this._variant  = variant;
    this._flying   = flying;
    this._row     = 0;     // direction row of a directional sheet
    this._view    = 'side';
    this._angle   = 0;     // ground angle a turning sprite points at
    this._lastState = null; // re-applied when the variant swaps the art under it

    this._baseConfig = getSpriteConfig(category, type);
    if (!this._baseConfig || !this._resolve(variant)) return;
    const states = [...this._states];

    const anchor = this._config.anchor ?? { x: 0.5, y: 0.5 };
    this.sprite = scene.add.sprite(0, 0, ...this._stillFrame(states[0]));
    this.sprite.setOrigin(anchor.x, anchor.y);
    if (this._config.scale != null) this.sprite.setScale(this._config.scale);
    if (this._config.tint != null) this._applyBaseTint();
    container.addAt(this.sprite, 0); // below the entity's overlay/HP-bar graphics

    if (this._config.platform) {
      this.platform = scene.add.image(0, 0, this._config.platform.key).setOrigin(anchor.x, anchor.y);
      this.platform.setScale(this._config.scale ?? 1);
      container.addAt(this.platform, 0);
    }

    // Shadow is not flipped or animated with the sprite: the light is fixed.
    const shadow = shadowSpec(this._config.ground, { flying });
    if (shadow) {
      ensureShadowTexture(scene);
      this.shadow = scene.add.image(0, 0, SHADOW_KEY)
        .setPosition(shadow.x, shadow.y)
        .setDisplaySize(shadow.width, shadow.height)
        .setAlpha(shadow.alpha);
      // Kept so the tier scale sizes from T1 rather than compounding.
      this._shadowSize = { width: shadow.width, height: shadow.height };
      container.addAt(this.shadow, 0); // under the sprite
    }

    this._createAnims();

    this.active = true;
    // One-shot states (attack) revert to a looping default when they complete.
    const start = this._states.has(initialState) ? initialState : states[0];
    this._defaultState = LOOPING.has(start)
      ? start
      : (this._states.has('idle') ? 'idle' : (this._states.has('move') ? 'move' : start));
    this.sprite.on('animationcomplete', this._onAnimComplete, this);
    this.setState(start);
  }

  // Resolves one texture key per state for `variant` (exact variant key, else
  // base). A state's def follows its key: a variant def describes the variant
  // sheet, so a state that fell back to the base art keeps the base def.
  // Returns false when no state has art.
  _resolve(variant) {
    const base = this._baseConfig;
    const config = variantConfig(base, variant);
    const registeredKeys = this.scene.game?.registry?.get('spriteKeys') ?? [];
    const { category, type } = this;
    const states = registeredStates(category, type, Object.keys(config.states ?? {}), registeredKeys, variant);
    if (states.length === 0) return false;
    const keys = {};
    const defs = {};
    for (const st of states) {
      keys[st] = resolveSpriteKey(category, type, st, variant, registeredKeys);
      const exact = keys[st] === variantTextureKey(category, type, st, variant);
      defs[st] = (exact ? config.states[st] : base.states?.[st]) ?? config.states[st];
    }
    this._config = { ...config, states: defs };
    this._states = new Set(states);
    this._keys = keys;
    return true;
  }

  // One animation per resolved key, so a base-art state shares the base
  // animation with every other entity of the type.
  _createAnims() {
    const { scene } = this;
    for (const st of this._states) {
      const def = this._config.states[st];
      if (!def.frames || def.frames <= 1) continue; // single-image state — no animation
      const texture = this._keys[st];
      for (const row of this._rows(def)) {
        const key = this._animKey(st, row);
        if (scene.anims.exists(key)) continue;        // idempotent across many entities of a type
        const start = row * def.frames;
        scene.anims.create({
          key,
          frames: def.atlasPrefix
            ? Array.from({ length: def.frames }, (_, i) => ({
                key: this._config.atlas.key, frame: this._frameName(def, row, i),
                // Extra ms on the last frame, for a pose held past its animation.
                ...(def.linger && i === def.frames - 1 && { duration: def.linger }),
              }))
            : scene.anims.generateFrameNumbers(texture, { start, end: start + def.frames - 1 }),
          frameRate: def.frameRate ?? 10,
          repeat: LOOPING.has(st) ? -1 : 0,
        });
      }
    }
  }

  // Row 0 keeps the bare texture key, so a one-row sheet is unchanged.
  _animKey(state, row = this._row) {
    return row > 0 && this._directional(this._config.states[state]) ? `${this._keys[state]}#${row}` : this._keys[state];
  }

  _directional(def) {
    return def?.rows > 1 || Boolean(def?.atlasPrefix && this._directions(def) > 1);
  }

  // A state may be drawn from fewer sides than the rest of its atlas.
  _directions(def) {
    return def.directions ?? this._config.directions ?? 1;
  }

  // Direction rows that exist as art: a full ring stores its right half only.
  _rows(def) {
    const n = def.atlasPrefix ? this._directions(def) : def.rows ?? 1;
    return Array.from({ length: n }, (_, r) => r).filter(r => !this.turns || !mirrorHeading(r, n).flip);
  }

  _frameName(def, row, i) {
    return `${def.atlasPrefix}_${row}_${i}`;
  }

  // Texture arguments for a state's first frame in the current direction.
  _stillFrame(state) {
    const def = this._config.states[state];
    if (def.atlasPrefix) return [this._config.atlas.key, this._frameName(def, this._directional(def) ? this._row : 0, 0)];
    return def.rows > 1 ? [this._keys[state], this._row] : [this._keys[state]];
  }

  // Swaps the art to another tier's (falling back per state to the base art)
  // and carries on showing whatever state was showing.
  setVariant(variant) {
    if (!this.active || variant === this._variant) return;
    this._variant = variant;
    const { tint } = this._config;
    this._resolve(variant);
    if (!this._config.directions) this._row = 0;
    else if (this.turns) this._faceRow(headingRow(this._angle, this._config.directions));
    const anchor = this._config.anchor ?? { x: 0.5, y: 0.5 };
    this.sprite.setOrigin(anchor.x, anchor.y);
    const shadow = this.shadow && shadowSpec(this._config.ground, { flying: this._flying });
    if (shadow) {
      this.shadow.setPosition(shadow.x, shadow.y);
      this._shadowSize = { width: shadow.width, height: shadow.height };
    }
    if (this._config.tint !== tint && !this._flashed) this._applyBaseTint();
    this._applyTierScale();
    this._createAnims();
    const state = this._states.has(this._lastState) ? this._lastState : this._defaultState;
    this.setState(state);
  }

  // Grows the art from its foot (S1) so a bigger tier still stands on its pad;
  // the shadow grows with it but stays put. Remembered while inactive so
  // tierScale() still reports the tier when there is no art.
  setTierScale(s) {
    this._tierScale = this._config?.ownTierSize ? 1 : s;
    if (this.active) this._applyTierScale();
  }

  _applyTierScale() {
    const s = this._tierScale;
    this._applyScale();
    this.sprite.y = this.pivotOffsetY();
    if (this.shadow) {
      this.shadow.setDisplaySize(this._shadowSize.width * s, this._shadowSize.height * s);
    }
  }

  _applyScale() {
    const base = (this._config.scale ?? 1) * this._tierScale;
    this.sprite.setScale(base * this._squashX, base * this._squashY);
    this.platform?.setScale(base * this._squashX, base * this._squashY);
  }

  tierScale() {
    return this._tierScale;
  }

  _footY() {
    const footY = this.active ? this._config.ground?.footY : undefined;
    return Number.isFinite(footY) ? footY : null;
  }

  pivotOffsetY() {
    const footY = this._footY();
    return footY == null ? 0 : pivotOffsetY(footY, this._tierScale);
  }

  // Ground contact at the current tier. The foot stays at footY (foot pivot);
  // height approximates the drawn art for centre-anchored sheets (plan P1).
  groundSpec() {
    const footY = this._footY();
    if (footY == null) return null;
    const s = this._tierScale;
    return { footY, width: this._config.ground.width * s, height: 2 * s * footY };
  }

  resolvedKey(state) {
    return this._keys?.[state] ?? null;
  }

  // Does this entity have registered art for `name`? Lets callers branch on
  // real art without reaching into the private state set.
  hasState(name) {
    return this.active && this._states.has(name);
  }

  setState(name) {
    if (!this.active || this._down || !this._states.has(name)) return;
    const oneShot = !LOOPING.has(name);
    if (this._busy && !oneShot) return; // don't interrupt a one-shot (attack) with a loop
    this._lastState = name;
    const def = this._config.states[name];
    if (!def.frames || def.frames <= 1) {
      if (this._directional(def)) this.sprite.anims.stop();
      this.sprite.setTexture(...this._stillFrame(name));
      return;
    }
    if (!this._busy) this._landed = false;
    this._busy = oneShot;
    this.sprite.play({ key: this._animKey(name), repeat: oneShot ? 0 : -1 }, true);
  }

  // Seconds from the start of a swing to the frame its blow lands on, so a caller
  // that knows when the damage is due can start the swing that much earlier.
  get windUp() {
    if (!this.hasState('attack')) return 0;
    const { hit = 0, frameRate } = this._config.states.attack;
    return hit / frameRate;
  }

  // The blow lands now: a swing already on that frame carries on, anything else (a
  // tick behind, cut short, or no wind-up at all) cuts straight to it.
  land() {
    if (!this.hasState('attack') || this._down) return;
    const { hit = 0 } = this._config.states.attack;
    if (this._swinging && this._frame === hit) return;
    this._lastState = 'attack';
    this._busy = true;
    this.sprite.play({ key: this._animKey('attack'), startFrame: hit, repeat: 0 });
  }

  // True once per swing, when it reaches the frame its blow lands on.
  takeBlow() {
    if (!this._swinging || this._landed || this._frame < (this._config.states.attack.hit ?? 0)) return false;
    this._landed = true;
    return true;
  }

  get _swinging() {
    return this._busy && this._lastState === 'attack';
  }

  // Zero-based, as the art tables count; Phaser counts from one.
  get _frame() {
    return (this.sprite.anims.currentFrame?.index ?? 1) - 1;
  }

  playOnce(name, onComplete) {
    if (!this.active || !this._states.has(name)) { onComplete?.(); return; }
    const key = this._animKey(name);
    this.sprite.once('animationcomplete', () => onComplete?.());
    this.sprite.play({ key, repeat: 0 }, true);
  }

  // Falls where it stood, then leaves the field, shadow and all, until revive().
  die() {
    if (!this.active) return;
    // A revive during the fall must not be hidden when the fall would have ended.
    const hide = () => { if (this._down) this._setVisible(false); };
    if (this._states.has('death')) {
      this._lastState = 'death'; // so a turn mid-fall carries on falling
      this.playOnce('death', hide);
    }
    this._down = true;
    if (!this._states.has('death')) hide();
  }

  revive() {
    if (!this.active) return;
    this._down = false;
    this._busy = false;
    this._setVisible(true);
    this.setState(this._defaultState);
  }

  _setVisible(on) {
    this.sprite.setVisible(on);
    this.shadow?.setVisible(on);
  }

  // Mid-swing or fallen: callers leave the facing alone until it is over.
  get acting() {
    return this._busy || this._down;
  }

  // Solid-white silhouette for a hit flash. The sprite is this component's to
  // own, so callers only say on or off; guarded so a per-frame call while the
  // flash holds does not re-tint every frame.
  setFlash(on) {
    if (!this.active || this._flashed === on) return;
    this._flashed = on;
    if (on) this.sprite.setTintFill(0xffffff);
    else    this._applyBaseTint();
  }

  // Status colour (slow cyan, burn orange, ...) that multiplies the art. Held
  // back while a flash is up so the flash stays solid white; setFlash(false)
  // then lands on this colour rather than plain white.
  setBaseTint(color) {
    if (!this.active) return;
    this._baseTint = color;
    if (!this._flashed) this._applyBaseTint();
  }

  // With no status up, art borrowed from another entity keeps its own tint.
  _applyBaseTint() {
    const tint = this._baseTint ?? this._config.tint;
    if (tint == null) this.sprite.clearTint();
    else this.sprite.setTint(tint);
  }

  // Multiplies the manifest and tier scale so the squash never loses the art's
  // size, and a pop plays from the tier's size (C5).
  setSquash(x, y) {
    if (!this.active) return;
    this._squashX = x;
    this._squashY = y;
    this._applyScale();
  }

  // Rendered size of the art, for callers that must lay out around the body
  // rather than around the entity's nominal radius. Null while inactive.
  // Reports the UNSQUASHED size: the squash is transient, and layouts computed
  // mid-squash (HP bar, status overlays) would otherwise persist wrong.
  getDisplaySize() {
    if (!this.active) return null;
    const { body } = this._config;
    if (body) return { width: body.width * this._tierScale, height: body.height * this._tierScale };
    return {
      width: this.sprite.displayWidth / this._squashX,
      height: this.sprite.displayHeight / this._squashY,
    };
  }

  setFacing(dirX) {
    if (!this.active || dirX === 0 || this._config.directions) return;
    const facesRight = (this._config.baseFacing ?? 'right') === 'right';
    this.sprite.setFlipX(facesRight ? dirX < 0 : dirX > 0);
  }

  // Art modelled per tier shows its own rank, so size and ember marks are not added.
  get ownTierSize() {
    return this.active && Boolean(this._config.ownTierSize);
  }

  // Art with a full ring of headings, which follows its target between shots.
  get turns() {
    return this._config?.directions > VIEWS;
  }

  // Points directional art along a screen direction; a no-op for mirrored art,
  // which setFacing handles.
  setHeading(dx, dy) {
    if (!this.active || !this._config.directions || (dx === 0 && dy === 0)) return;
    if (this.turns) { this._setAngle(groundAngle(dx, dy)); return; }
    const { view, flip } = viewFor(dx, dy, this._view);
    this._view = view;
    this.sprite.setFlipX(flip);
    this._setRow(VIEW_ROWS[view]);
  }

  // One frame of turning towards a target, at `radPerSec`.
  turnToward(dx, dy, radPerSec, dt) {
    if (!this.active || !this.turns) return;
    this._setAngle(turnAngle(this._angle, groundAngle(dx, dy), radPerSec * dt));
  }

  _setAngle(angle) {
    this._angle = angle;
    const before = this._row;
    this._faceRow(headingRow(angle, this._config.directions));
    if (this._row !== before) this._showRow();
  }

  // Changes direction without restarting the stride or the recoil.
  _setRow(row) {
    if (row === this._row) return;
    this._row = row;
    this._showRow();
  }

  _faceRow(heading) {
    const { row, flip } = mirrorHeading(heading, this._config.directions);
    this._row = row;
    this.sprite.setFlipX(flip);
  }

  _showRow() {
    const name = this._lastState;
    const def = this._config.states[name];
    if (!this._directional(def)) return;
    if (!def.frames || def.frames <= 1) { this.sprite.setTexture(...this._stillFrame(name)); return; }
    const startFrame = Math.max(0, this._frame);
    this.sprite.play({ key: this._animKey(name), startFrame, repeat: LOOPING.has(name) ? -1 : 0 });
  }

  // Barrel tip relative to the entity, or null for art without one.
  muzzleOffset() {
    return this.active && this._config.muzzle ? muzzleOffset(this._angle, this._config.muzzle) : null;
  }

  // Drops an unfinished attack, for a unit that walks off mid-swing.
  endAttack() {
    if (!this._swinging) return;
    this._busy = false;
    this.setState(this._defaultState);
  }

  _onAnimComplete() {
    // Looping anims never fire this; for one-shots, clear busy and return to the
    // default loop (per-frame call sites then resume move/idle next frame).
    this._busy = false;
    this.setState(this._defaultState);
  }

  destroy() {
    if (this.sprite) { this.sprite.destroy(); this.sprite = null; }
    if (this.platform) { this.platform.destroy(); this.platform = null; }
    if (this.shadow) { this.shadow.destroy(); this.shadow = null; }
    this.active = false;
  }
}
