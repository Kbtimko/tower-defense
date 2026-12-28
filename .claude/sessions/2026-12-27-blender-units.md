# 2026-12-27: Blender heroes, soldiers and sentry

- #192 and #193 were merged. Added a ready prompt for the project clean-up to backlog item 124.
- Built one rig and one set of moves for every person, then dressed it as four heroes and five soldier tiers. The sentry turns through 16 headings.
- T3 soldiers were olive at first and looked like T1, so they became steel.
- Real tier art made the boot-time recolouring, tier scaling and drawn shield unnecessary; all removed.
- 29 tests were pinned to the old art or the recolouring. Rewrote them, added new ones, and broke the code in 17 places to prove they notice.
- The screen harness checked for a texture key per soldier, which atlas art does not have. It now checks that the frame on screen belongs to the soldier's tier.
