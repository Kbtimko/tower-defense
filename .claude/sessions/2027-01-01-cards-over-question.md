# 2027-01-01: release checked live, info cards over the question (#129)

- Opened release PR #211 on 2026-12-30; the user merged it. Live site checked in two browsers, clean.
- A reload in the middle of loading makes WebKit log "access control checks" for each cancelled download. That is the test script, not the game: the same run without a reload logs nothing.
- #129 was logged from the code only. A browser check showed it was real (34-43% of the question covered on desktop, 60-63% at iPhone size), then the fix: `_showConfirmExit` closes the cards as Settings and the Codex do.
- No open `[auto]` backlog item is left; the next ones need the user.
