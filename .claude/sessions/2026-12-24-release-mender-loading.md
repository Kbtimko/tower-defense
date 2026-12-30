# 2026-12-24 — release: Mender and faster loading

**Accomplished:**
- Merged #179, #180 and #182 into `visual/integration`, tested them together (4,576 tests, four-device flow), and released them with #184. The user merged #184.
- Live check: bundle identical to the tested build; 3 loads reached the menu and opened maps 3 and 8, no errors. One hit a slow connection and the rescue recovered it (title 7.7 s, against about 2 s for the others).

**Decisions made:**
- The release branch was pinned at 397d8cd, so PRs merged into `visual/integration` later could not slip into the deploy.

**Where we left off:** The user still has to try the live site on a phone and playtest the Mender on maps 6, 9 and 10. Next in the backlog without input: #107 (CI), #108, #109, #115, #116, #117, #118.
