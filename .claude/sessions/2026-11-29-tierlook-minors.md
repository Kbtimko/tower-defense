# 2026-11-29 — Tier-look harness minors (#73 b, f)

**Accomplished:**
- #163 (#71 a, g, h) merged.
- Built #73 (b, f) on `chore/73-tierlook-minors`.
- Spec: `docs/superpowers/specs/2026-11-29-tierlook-minors-design.md`. Plan: `docs/superpowers/plans/2026-11-29-tierlook-minors.md`.
- Commits:
  - b570929: docs
  - f4ebb14: (b) `clearPads` + `towerFootprints`, used by `tierLooksPlan`
  - dacce98: (f) the derived ladder
  - b3a7224: fix wave (mismatched-pair pin; derived map-9 pad need)
- **Offline A/B on real map-9 data:**
  - identical picks today;
  - with mage `t4a` widened to 60, the old picker keeps pads 6 and 2 and the new one drops them (15 clear, 10 needed).
- **Live:** desktop1440 `--screens` exited 0, with all tier-look boards and crops.
- Suite: 4370 tests in 275 files, exit 0.

**Decisions made:**
- **A conservative check:** every footprint at the T4 scale, because pads are chosen before tiers are assigned.
- **An empty footprint list throws** rather than clearing every pad.
- **Both optional final-review Minors taken** in one fix wave.
- **`towerFootprints` stays strict** (no base fallback). The 36px test fails first on a groundless variant.
- **Trailers:** all three implementer commits carried the Opus line. No amend was needed.

**Where we left off:**
- PR open into `visual/integration`.
- With the user: #67, #82, 6.4/G5, G3/#30, #87.
- Next `[auto]`: #79 (GPU launch args for the matrix; needs an idle host).
- Still owed from #85: a real GPU `npm run perf` on an idle host. Load hit about 16 during this run.
