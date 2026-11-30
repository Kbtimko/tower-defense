# Tier-look harness minors Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The tier-look capture picks pads clear at every tier's footprint, and the pad-fit "each tier draws wider" test derives its tier list from `VARIANT_KEYS`.

**Architecture:** Two pure helpers, `towerFootprints` in `tierLookMath.js` and `clearPads` in `deviceFlow.js` (beside `pickPads`), replace the inline greedy loop in `scripts/capture.mjs` `tierLooksPlan`. One test in `tierLookPadFit.test.js` is rewritten to iterate a derived ladder.

**Tech Stack:** Vanilla ES modules, Vitest 2.

**Spec:** `docs/superpowers/specs/2026-11-29-tierlook-minors-design.md`

## Global Constraints

- `clearPads` keeps pads in `pickPads(map, map.towerSlots.length)` order. It keeps a pad when no ordered footprint pair `(a, b)`, with `a` on a kept pad and `b` on the candidate, gives `footprintClash` at scale `s`.
- `clearPads(map, [], s)` throws `Error('clearPads: no footprints')`.
- `towerFootprints(entry)` returns `entry.ground` first, then `entry.variants[v].ground` for each declared variant, in declaration order. It returns `[entry.ground]` when `variants` is absent.
- `tierLooksPlan` passes `TIER_SCALE.tower.t4a` as `s`. Its error message and `need` are unchanged.
- No game-runtime behaviour changes: `tierLookMath.js` must not gain imports from `src/ui/` or `deviceFlow.js`.
- Commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

- **A footprint list that is empty or missing variants** must not pass silently. It is covered by the throw and by the per-tower count test in Task 1.
- **Map 9 must still clear the 10 pads** the run needs. Covered by the real-data test in Task 1.
- **The (f) test must not go vacuous** if `VARIANT_KEYS` shrinks. Covered by the level guard in Task 2.

---

### Task 1: `towerFootprints` + `clearPads`, used by `tierLooksPlan` (#73b)

**Files:**
- Modify: `src/systems/tierLookMath.js` (add `towerFootprints`)
- Modify: `src/systems/deviceFlow.js` (add `clearPads`; import `footprintClash` from `./tierLookMath.js`)
- Modify: `scripts/capture.mjs:71` (the import), `:1633-1646` (the `tierLooksPlan` comment and loop)
- Test: `src/systems/tierLookMath.test.js`, `src/systems/deviceFlow.test.js`

**Interfaces:**
- Produces: `towerFootprints(entry) → Array<{footY, width}>`; `clearPads(map, footprints, s) → number[]` (pad indices).

- [ ] **Step 1: Write the failing tests**

In `tierLookMath.test.js` (add `towerFootprints` to the import, and import `SPRITE_MANIFEST` from `../data/sprites.js` and `VARIANT_KEYS` from `../assets/artJob.js`):

```js
describe('towerFootprints', () => {
  it('is the base ground alone with no variants', () => {
    const g = { footY: 11, width: 22 };
    expect(towerFootprints({ ground: g })).toEqual([g]);
  });
  it('lists the base ground, then each variant ground in declaration order', () => {
    const entry = { ground: { footY: 11, width: 22 }, variants: { t3: { ground: { footY: 13, width: 26 } }, t2: { ground: { footY: 12, width: 24 } } } };
    expect(towerFootprints(entry)).toEqual([{ footY: 11, width: 22 }, { footY: 13, width: 26 }, { footY: 12, width: 24 }]);
  });
  it('gives every tower one footprint per tier', () => {
    const towers = SPRITE_MANIFEST.filter((e) => e.category === 'tower');
    expect(towers.length).toBeGreaterThan(0);
    for (const t of towers) expect(towerFootprints(t), t.type).toHaveLength(1 + VARIANT_KEYS.length);
  });
});
```

In `deviceFlow.test.js` (add `clearPads` to the import; import `towerFootprints` from `./tierLookMath.js`, `SPRITE_MANIFEST` from `../data/sprites.js` and `TIER_SCALE` from `../data/tierLooks.js`):

```js
describe('clearPads', () => {
  // Same row, 60 world px apart. At s = 1.4 a width-30 pair spans 42 px and a
  // 30/50 pair 56 px (both clear), but a width-50 pair spans 70 px (a clash).
  const map = { towerSlots: [[0.5, 0.5], [0.5 + 60 / 1280, 0.5]] };
  const base = { footY: 20, width: 30 };
  const wide = { footY: 20, width: 50 };
  it('keeps both pads when only the base footprint is checked', () => {
    expect(clearPads(map, [base], 1.4)).toEqual([0, 1]);
  });
  it('drops the less central pad when a variant footprint clashes', () => {
    expect(clearPads(map, [base, wide], 1.4)).toEqual([0]);
  });
  it('throws on an empty footprint list instead of clearing every pad', () => {
    expect(() => clearPads(map, [], 1.4)).toThrow('clearPads: no footprints');
  });
  it('clears the 10 pads the map-9 tier-look run needs at every tier footprint', () => {
    const fps = SPRITE_MANIFEST.filter((e) => e.category === 'tower').flatMap(towerFootprints);
    expect(clearPads(MAPS[9], fps, TIER_SCALE.tower.t4a).length).toBeGreaterThanOrEqual(10);
  });
});
```

- [ ] **Step 2: Run them to verify they fail**

Run: `npx vitest run src/systems/tierLookMath.test.js src/systems/deviceFlow.test.js`
Expected: FAIL, with `towerFootprints` / `clearPads` not exported (`is not a function`).

- [ ] **Step 3: Implement**
- In `tierLookMath.js`, add `export function towerFootprints(entry)` with a one-line *why* comment: every tier's art plants a different foot.
- In `deviceFlow.js`, add `export function clearPads(map, footprints, s)` after `pickPads`. Move the greedy loop out of `tierLooksPlan`. Each footprint is placed at `{ ...padWorldPoint(map, pad), footY, width }`.

- [ ] **Step 4: Switch `tierLooksPlan` over**
- Replace its `at` / `clash` / loop with `const pads = clearPads(map, kinds.flatMap(towerFootprints), s);`.
- Change its comment's "no tower pairing at the T4 scale" to "no pairing of any tower tier's footprint at the T4 scale".
- Import `clearPads` from `deviceFlow.js` and `towerFootprints` from `tierLookMath.js`. Drop `footprintClash` from the `tierLookMath.js` import, since nothing else in `capture.mjs` uses it (`grep -n footprintClash scripts/capture.mjs` must print nothing).

- [ ] **Step 5: Run the tests and the harness plan to verify**

Run: `npx vitest run src/systems/tierLookMath.test.js src/systems/deviceFlow.test.js src/systems/tierLookPadFit.test.js`
Expected: PASS.

Run: `node --check scripts/capture.mjs; echo EXIT $?`
Expected: `EXIT 0`. Do not import or run `capture.mjs` itself: it runs `main`, which builds and launches a browser.

- [ ] **Step 6: Mutation check.** Paste each failing output into the report, then revert.
- (i) Make `towerFootprints` return `[entry.ground]`. Expected: "gives every tower one footprint per tier" fails.
- (ii) Make `clearPads` check only `footprints[0]`. Expected: "drops the less central pad when a variant footprint clashes" fails.

- [ ] **Step 7: Run the full suite.** Run `npm test > /private/tmp/claude-501/-Users-keithtimko-projects-tower-defense/8a95f03b-58d2-452c-b9a7-6b7e063ddf52/scratchpad/t73-task1.log 2>&1; echo EXIT $?`. Expected: `EXIT 0`. Report the test and file counts from the log.

- [ ] **Step 8: Commit**

```bash
git add src/systems/tierLookMath.js src/systems/tierLookMath.test.js src/systems/deviceFlow.js src/systems/deviceFlow.test.js scripts/capture.mjs
git commit -m "fix(capture): tier-look pads clear at every tier's footprint (#73b)"
```

---

### Task 2: derive the tier ladder in "each tier draws wider" (#73f)

**Files:**
- Modify: `src/systems/tierLookPadFit.test.js` (the "each tier draws wider than the tier below" test)

**Interfaces:**
- Consumes: `VARIANT_KEYS` (already imported), `TIER_SCALE.tower`.

- [ ] **Step 1: Rewrite the test**

```js
  it('each tier draws wider than every tier below it', () => {
    const ladder = ['t1', ...VARIANT_KEYS];
    const level = (v) => Number(v[1]);
    // An emptied VARIANT_KEYS would leave nothing to compare.
    expect(new Set(ladder.map(level)).size).toBeGreaterThanOrEqual(4);
    const drawn = (t, v) => (v === 't1' ? t.ground.width : t.variants[v].ground.width) * TIER_SCALE.tower[v];
    for (const t of towers) {
      for (const hi of ladder) for (const lo of ladder) {
        if (level(lo) < level(hi)) expect(drawn(t, lo), `${t.type} ${lo}<${hi}`).toBeLessThan(drawn(t, hi));
      }
    }
  });
```

- [ ] **Step 2: Run it**

Run: `npx vitest run src/systems/tierLookPadFit.test.js`
Expected: PASS (5 tests).

- [ ] **Step 3: Mutation check.**
- Temporarily set `t3: 1.5` in `TIER_SCALE.tower` (`src/data/tierLooks.js`). Re-run, and paste the failure, which names `t3<t4a`. Revert.
- Then temporarily change the ladder to `['t1']`. Paste the level-guard failure. Revert.

- [ ] **Step 4: Run the full suite.** Run `npm test > /private/tmp/claude-501/-Users-keithtimko-projects-tower-defense/8a95f03b-58d2-452c-b9a7-6b7e063ddf52/scratchpad/t73-task2.log 2>&1; echo EXIT $?`. Expected: `EXIT 0`.

- [ ] **Step 5: Commit**

```bash
git add src/systems/tierLookPadFit.test.js
git commit -m "test(tier-looks): derive the draws-wider ladder from VARIANT_KEYS (#73f)"
```
