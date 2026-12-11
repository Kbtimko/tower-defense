# 2026-12-07 — Life-lost flash outlives the level

**Accomplished:** #93 merged (PR #171). Shipped #95 on `fix/95-life-lost-flash-outlives-level` (PR into `visual/integration`). `GameScene.shutdown()` removes `life-lost-frame` from `#game`, next to the #93 overlay cleanup, so the red edge glow no longer plays over MapSelect or a retried level. Live A/B through the real Exit → Abandon Level buttons: base still had the glow at opacity 0.42–0.55 about 200 ms into MapSelect; head had none, with 0 page errors. Suite: 4412 tests in 276 files. Matrix: 4/4 passed.

**Decisions made:** Dropped the planned "no #game" test because `#story-banner` lives inside `#game`, so that state can't happen. Left `_resetHudPulses()` alone, since it runs in `create()` and its test pins it to `#hud-layer`. The final review found nothing else of this kind outliving the level.

**Where we left off:** PR open into `visual/integration`. No ready `[auto]` items remain. With the user: #67, #82, 6.4 publish (G5), G3 with the #30 playtest, #87.
