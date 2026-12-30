# 2026-12-24 — page identity (#108)

**Accomplished:** tab icon, home-screen icons, description, share image and web manifest, with a generator script and a test that checks every link and image size.

**Decisions made:**
- Beacon icon, over a four-point star (reads as an AI logo) and an "L" monogram.
- Share image is the README's wave 18 screenshot with the title above it.
- Images are committed, not generated at build time: Vercel has no browser.

**Where we left off:** the PR waits for the user. Check the link preview after the next release to `main`. #109 (save tools) is next.
