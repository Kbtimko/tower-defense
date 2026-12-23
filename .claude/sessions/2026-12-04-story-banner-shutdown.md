# 2026-12-04 — story banner outliving its level (#91)

**Accomplished:**
- #167 (#78) merged. #91 `[auto]`: spec `docs/superpowers/specs/2026-12-04-story-banner-shutdown-design.md`, plan `docs/superpowers/plans/2026-12-04-story-banner-shutdown.md`. Task `0f14b5d` (`shutdown()` hides the banner; two live-scene harness tests); task review clean; Opus final review approve.
- Live: base `a4906e2` built from a clean export shows the banner over the world map after Abandon; head hides it (inert). Matrix on head: 17/18/18/18 PASS on Metal.

**Decisions made:**
- Dropped a planned "shutdown before create" test as vacuous (it only evaluated `?.`).
- The final review found my spec wrong: a same-frame last-leak defeat CAN leave a banner up (`_checkWaveComplete` has no `over` guard). Verified in code, corrected the spec; the fix already covers it via `shutdown`. The missing guard itself is backlog #92.
- Short-lived overlays outliving the level (boss-frame pulse, toasts) logged as #93, low priority.

**Where we left off:** PR open into `visual/integration`. Ready `[auto]`: #92, #93. With the user: #67, #82, 6.4 publish (G5), G3 desktop with the #30 playtest, #87 ESLint.
