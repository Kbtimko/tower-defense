# 2026-12-23 — phone stuck at "Loading 100%"

**Accomplished:**
- **Release #177** put `visual/integration` live; the user's phone then stuck on the loading screen. The boot code was not changed by that release.
- **Reproduced** on the live build by never answering one sound decode: "Loading 100%" for good. Fixed build, same fault: title in about 4 s, menu music plays (Chromium), title shows (iOS 26.5 simulator, Safari).
- **Fix:** sounds load in `AudioScene`, behind the menu.

**Decisions made:**
- **No timeout on the boot loader.** Removing the wait is simpler, and the menu shows sooner on every device.
- **A late sound effect is dropped, late music starts.** A click sound seconds late is worse than none.

**Where we left off:** hotfix PR open into `main`; the user confirms on their phone. Then port to `visual/integration`, and finish the healer PR (#101).
