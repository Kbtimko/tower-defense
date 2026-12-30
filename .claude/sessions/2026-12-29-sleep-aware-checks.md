# 2026-12-29 — device checks notice the Mac sleeping (#123)

**Accomplished:** A device check that fails after the Mac slept runs once more, and says why the first try failed. A failure without a sleep is reported as before.

**Proved on a real sleep:** the lid was closed while the iPhone flow was running (`pmset`: 325 s). The new harness reran it and passed 19/19. The old one, hit by the next sleep, failed at step 7 without mentioning it.

**Learned:** the sleep shows as a `page.screenshot` or wait timeout at whatever step was running, so the step named in the failure says nothing about the cause. One 14 s freeze did not fail the flow.

**Also today:** #207 merged. A Vercel build froze while cloning from GitHub and held up every project for 34 minutes, because the Hobby plan builds one at a time. Cancelled it; no change made to the project.

**Where we left off:** PR open. Next `[auto]` item is #127.
