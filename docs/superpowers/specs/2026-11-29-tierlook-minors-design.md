# Tier-look harness minors — design (#73 b, f)

**Backlog:** #73 `[auto]` (4.2 deferred minors), sub-items (b) and (f). Self-approved under the `[auto]` rule. (c), (d) and (e) stay in the backlog.

## The asks, literally

> (b) `capture.mjs` `tierLooksPlan` picks pads from base ground only.
> (f) `tierLookPadFit.test.js` "each tier draws wider" hardcodes `['t1','t2','t3','t4a','t4b']` (use `['t1', ...VARIANT_KEYS]`).

## Verified (2026-11-29, `29a333d`)

**(b)**
- `tierLooksPlan` keeps a pad only when no pair of tower kinds, measured by each kind's **base** `ground`, would put contact shadows on top of a kept pad at the T4 scale (1.4).
- The plan then builds T1, T2, T3, T4A and T4B towers on those pads. Each tier draws with its own variant `ground`.
- The variant grounds differ from the base. For example, archer `t4b` has width 35.9 against 37.4, and mage `t4a` has footY 29.5 against 22.7.
- So a pad that clears at the base footprint can still clash at a variant's footprint.
- **Measured on map 9:** the base-only and all-variant footprints pick the same 20-pad order. None of the first 10 pads (the ones used) clashes under any variant footprint.
- **So today's run is unchanged.** The fix stops a future re-bake from silently stacking shadows in the tier-look shots.
- The pad choice lives inside `capture.mjs`, where no unit test reaches it.

**(f)** The test destructures a hardcoded five-tier list. A sixth variant added to `VARIANT_KEYS` would never be compared.

## Design

**(b)**
1. **`towerFootprints(entry) → {footY, width}[]`**, pure, in `src/systems/tierLookMath.js`. It returns `entry.ground` followed by the `ground` of each declared variant.
2. **`clearPads(map, footprints, s) → number[]`**, pure, in `src/systems/deviceFlow.js` next to `pickPads`. It is the greedy loop moved out of `tierLooksPlan`:
   - pads are visited in `pickPads(map, map.towerSlots.length)` order;
   - a pad is kept when, against every kept pad, no ordered pair of footprints `(a, b)` gives `footprintClash` at scale `s`;
   - an empty `footprints` list throws `clearPads: no footprints`, because otherwise every pad would clear and the check would pass vacuously.
3. **`tierLooksPlan`** calls `clearPads(map, kinds.flatMap(towerFootprints), TIER_SCALE.tower.t4a)`. Its comment now says "any tier's footprint". The unused `footprintClash` import leaves `capture.mjs`.

**(f)** "Each tier draws wider" derives the ladder as `['t1', ...VARIANT_KEYS]`:
- the tier level is the variant's digit;
- every tier must draw wider than every tier at a lower level, so T4A and T4B are not compared with each other;
- a guard asserts the ladder covers at least four levels, so an emptied `VARIANT_KEYS` fails.

## Approaches

1. **Pure helpers in the existing modules (chosen).** This is the only way a unit test can reach the pad choice. It follows `pickPads` and `padWorldPoint`, which already live in `deviceFlow.js` for the harness.
2. **Edit `tierLooksPlan` in place.** One line, but it stays untested: the only check is a full `--screens` run, which passes today either way. Rejected.
3. **Size the footprint by each pad's assigned tier.** This is exact, but pads are chosen before tiers are assigned to them, and the cheap conservative check already clears 20 pads against the 10 needed. Rejected.

## Rulings (mine)

- **Conservative check: every footprint, at the T4 scale.** A T1 is never drawn at 1.4, so a pad could be dropped that would really fit. If wrong: fewer pads clear. Map 9 has a margin of 10, and the throw names the shortfall.
- **The empty-list throw** is the one guard added beyond the ask. A silent all-pads result is the vacuous pass this harness has been bitten by before.

## Edge cases

| Case | Expected |
|---|---|
| entry with no `variants` | `[ground]` |
| entry with variants | base first, then one per variant |
| every real tower | `1 + VARIANT_KEYS.length` footprints |
| two pads clear at the base footprint but clash at a variant footprint | `clearPads` keeps only the more central one |
| the same pads with the base footprint only | both kept |
| `footprints` empty | throws `clearPads: no footprints` |
| map 9, real manifest, T4 scale | at least 10 pads (the run needs 2 × 5) |
| `VARIANT_KEYS` emptied | the (f) level guard fails |
