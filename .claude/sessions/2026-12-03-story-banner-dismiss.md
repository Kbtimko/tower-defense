# 2026-12-03 — story banner dismiss (#78) and the owed perf run

**Accomplished:**
- #166 (#90) merged. Ran the owed `npm run perf -- --maps 4,5,6,7,8,9` on `bbcde1f`: 12/12 PASS at 60 fps, p95 16.7-16.8 ms. Every map is now measured clean.
- #78 `[auto]`: spec `docs/superpowers/specs/2026-12-03-story-banner-dismiss-design.md`, plan `docs/superpowers/plans/2026-12-03-story-banner-dismiss.md`. Task `a53a97d` (StoryManager: clear on hide, read before hide, `inert` while hidden); task review clean; Opus final review ready; fix wave `a3f865a` (chained banner not inert); re-review clean.
- Live: base reproduced #78 with real input (Send Wave click, Tab to the hidden ✕, Enter → banner 2 with the countdown not held); head: hidden ✕ never a tab stop, nothing reappears, the two-banner keyboard chain still works.

**Decisions made:**
- The backlog said "unreachable"; measuring showed the hidden ✕ in the Tab order, so the fix was widened to `inert` (ruling).
- Focus is not moved when the banner hides (drops to `<body>`).
- The carried-over banner after leaving a level is real (screenshot over the world map) but outside StoryManager: new backlog #91.

**Where we left off:** PR open into `visual/integration`. Ready `[auto]`: #91. With the user: #67, #82, 6.4 publish (G5), G3 desktop with the #30 playtest, #87 ESLint.
