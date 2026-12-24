# First HP Bar and Expanding Rings Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Enemy HP bars start where they stay, and EMP and airstrike rings look like rings.

**Architecture:** Two local fixes: one draw call moves in `Enemy`'s constructor, and both rings go through the existing `_expandingRing` at full drawn size.

**Tech Stack:** Phaser 3.90, Vitest with jsdom, Playwright for the live check.

**Spec:** `docs/superpowers/specs/2026-12-24-first-bar-and-rings-design.md`

## Global Constraints
- No balance, timing or colour changes. `spawnHealRing` output is unchanged.
- One HP bar draw in the constructor, not two.

## Review Focus
- An enemy with no registered art still gets a bar.
- Every enemy type with art, not only the one tested, has the same bar before and after its first hit.
- The ring's final radius equals the old one.

### Task 1: Both fixes

**Files:**
- Modify: `src/entities/Enemy.js` (constructor), `src/entities/Enemy.test.js`, `src/systems/ParticleSpawner.js` (`spawnAirstrikeRing`, `spawnEMPRing`, `_expandingRing`), `src/systems/ParticleSpawner.test.js`

- [x] **Step 1:** In the running game, before any change, freeze the scene and capture an unhurt enemy's bar, the same enemy after one hit, and each ring mid-flight. Confirm or refute both faults.
- [x] **Step 2:** Failing tests: for every enemy type, the bar's rectangle after construction equals the one after a first hit (x, y, width of the background, not the fill); an enemy without art uses the radius layout; EMP and airstrike rings are drawn at their final radius with a 3 px stroke and tween scale 0 to 1.
- [x] **Step 3:** Make them pass. Replace the existing test "leaves the EMP ring as it was", which pins the fault. Drop `_expandingRing`'s `scaleTo` if every caller now passes 1.
- [x] **Step 4:** Run the Enemy*, hpBar and ParticleSpawner tests, lint and build. Check each new test fails with its fix reverted. Repeat Step 1's captures. Commit (`fix: lay out the first HP bar from the sprite, keep EMP and airstrike rings open (#115, #116)`).

Landed: cdfdfda, then two fix rounds: 58501a6 (12 px stroke for EMP and airstrike, the 3 px in Step 2 was nearly invisible) and 3360f00 (sparks landed at twice the target's coordinates).

### Task 2: Live proof (controller)
- [x] **Step 1:** View the before and after captures. Run the full suite, then the desktop and iphone device flows.
