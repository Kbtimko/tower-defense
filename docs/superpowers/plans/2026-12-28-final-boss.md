# Plan: the final boss (#102)

Spec: `docs/superpowers/specs/2026-12-28-final-boss-design.md`.

1. Model, animate and pack her (`scripts/blender/overmind.py`).
2. Phase rules as a pure module, wired into the game and the simulator.
3. Sprite support: one-sided states, a held last frame, a tint per variant.
4. Scene: brood spawning, holds, gate loss, delayed win, health bar, music cue, story lines.
5. Tune map 10 with `npm run balance -- --map 9`; re-record only the `9:*` entries of `legacyGolden.json`.
6. Tests shown to fail without each change, then a live run on desktop and phone.
