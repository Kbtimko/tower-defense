# 2026-12-28: hits timed to the animations

- #201 (icons) was merged.
- Swings now start early so the weapon arrives when the damage does; damage timing and balance are unchanged.
- Learned: a scratch browser script needs `GPU_ARGS` from `scripts/captureCore.mjs`. Software drawing runs a 2x page at a few frames a second and looks like a hang.
- Learned: animation timing is only exact if sprites run at game speed, so `anims.globalTimeScale` follows the 2x button and hit-stops. It is shared by all scenes and reset on shutdown.
- Next: the final boss (#102), whose design needs the owner's approval first.
