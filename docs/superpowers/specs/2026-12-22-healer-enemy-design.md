# Veth Mender: the healer enemy (#101, first of four)

**Intent:** the first enemy with an ability. It keeps the enemies around it alive, so the player has a reason to change what a tower shoots (#100) instead of adding more of the same towers. Direction from the user on 2026-12-22: "add a healer".

**Non-goals:** the other #101 enemies; new art or sound (tinted brute art now, own art later through the manifest); a story beat; changing map id 7, whose difficulty is frozen (backlog #12); retuning anything else.

## Approaches

1. **Pulse heal in a radius (chosen).** Every few seconds it heals everything near it. Easy to see, countered by killing it, stunning it or splitting the group.
2. Constant regeneration aura: smoother, but invisible; players would only notice "enemies feel tanky".
3. Single-target heal beam: clearest link, but needs new art and barely matters in a crowd.

## Behaviour

- **Stats:** `mender`, "Veth Mender", icon 💚, 120 HP, speed 45, armour 0, reward 22, colour `0x6effaa`, radius 10, ground. HP and reward equal a brute's on purpose: swapping brutes for menders one for one keeps each map's HP budget, gold and hero levelling where they are.
- **Heal:** `heal: { radius: 90, interval: 2.5, fraction: 0.15 }`. Every `interval` seconds, each other living enemy within `radius` gains `fraction` of the **mender's own max HP** (18 at base). Tying it to the mender makes it grow with the wave ramp without making titans immortal.
- Never above max HP. Never heals itself or another mender, so two menders cannot keep each other alive. Several menders in range all count.
- First pulse comes one interval after it spawns. A stunned mender's timer stands still. Slowed or blocked menders still heal.
- **Matchups:** sniper 1.5x, archer 1.25x. The towers that pick targets are the answer.
- **Look:** brute sheets at scale 0.75 with a permanent `0x6effaa` tint; status colours and the hit flash still win while active. A small white-outlined green cross floats above the HP bar, so it is not told apart by colour alone; it goes when the mender dies. A pulse that healed someone shows an expanding green ring of the real radius. No ring when nobody needed healing.
- **Told to the player:** codex, wave preview and briefing threats list it. Codex and wave preview add a line built from the numbers: `Heals nearby enemies every 2.5s`.

## Waves

- Debut on map id 2 (The Crater): it teaches nothing new today and is the simulator's one TOO EASY map. The debut is one mender behind brutes.
- Then ids 3, 4, 5, 6, 8, 9, one or two per wave, rising to at most four in a wave on 8 and 9. Always swapped 1:1 for brutes in the same wave and listed right after them, so it walks in behind them.
- Ids 0, 1 and 7 do not change.

## Edge cases

Target at full HP; heal capped at max; target exactly on the radius; mender dead or stunned on the frame it would pulse; an enemy killed the same frame is not revived; no enemies near; two menders; a long frame crossing more than one interval heals once per interval; Graphics fallback when art is missing.

## Success

Simulator and game share the heal rule. Every map's `totalEnemyHpForMap` is unchanged. In `npm run balance` ids 0, 1 and 7 keep their rows, no map becomes PUNISHING or UNWINNABLE, and id 6 keeps at least 20% of lives. In the running game an injured enemy near a mender visibly gains HP, and stops when the mender is stunned or killed.
