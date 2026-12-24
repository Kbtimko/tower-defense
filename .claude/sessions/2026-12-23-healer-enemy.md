# 2026-12-23 — healer enemy (#101, first of four)

**Accomplished:**
- **Veth Mender:** heals enemies within 90 px every 2.5 s for 15% of its own max HP. One shared rule, `src/systems/healPulse.js`, for the game and the simulator.
- **Look:** the brute's sheets tinted mint, a green cross badge and a pulse ring. Codex and wave preview describe the ability.
- **Waves:** swapped 1:1 for brutes on maps 3-7, 9 and 10. Map 8 has none (difficulty frozen by #12).
- **Map 4's countdown 29 to 30 s:** the menders had made auto-send much harder than waiting (22% of lives kept against 61%). A test now holds that rule on map 4.

**Decisions made:**
- **Golden tests keep their original numbers.** They play the waves with menders turned back into brutes, which also proves the swap is 1:1.
- **Map 7 has one mender only:** more fell below the 20%-of-lives floor.
- **`normalize.py` skips entries that borrow another entry's sheets,** or it would process the brute's art twice.

**Where we left off:** healer PR open into `visual/integration`. #176 merged, and #177 released integration to `main` without the healer (#99 done). The user picks the next enemy (shield, splitter, disabler).
