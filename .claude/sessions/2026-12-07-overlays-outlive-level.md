# 2026-12-07 — Overlays outlive the level

**Accomplished:** #94 merged (PR #170). Shipped #93 on `fix/93-overlays-outlive-level` (PR into `visual/integration`). A new `WaveBanner.hide()` clears the wave line, the boss line and the boss edge pulse, and `GameScene.shutdown()` calls it and removes toasts, next to the #91 story-banner call. Live A/B through the real Exit → Abandon Level buttons. Base: 300 ms into MapSelect the boss frame was still pulsing (opacity 0.18) and a toast sat over the world map. Head: neither, and 0 page errors after the orphaned toast timer fired. Suite: 4410 tests in 276 files.

**Decisions made:** All three banner elements are cleared, not just the frame, because all sit outside `#hud-layer`. Toasts over the results screen stay out of scope. The final review's comment note was a comment-only fix, which I made directly. The life-lost red flash has the same flaw and became #95 instead of widening the PR.

**Where we left off:** PR open into `visual/integration`. Next ready `[auto]`: #95 (very low priority). With the user: #67, #82, 6.4 publish (G5), G3 with the #30 playtest, #87.
