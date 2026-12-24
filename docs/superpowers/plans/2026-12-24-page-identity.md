# Page Identity Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The game has a tab icon, a home-screen icon, a description and a share preview.

**Architecture:** Static files in `public/`, linked from `index.html`, rendered once by a script from one SVG and one existing screenshot.

**Tech Stack:** Vite 5 static assets, Playwright (already a dev dependency), Vitest.

**Spec:** `docs/superpowers/specs/2026-12-24-page-identity-design.md`

## Global Constraints
- No new dependencies. No game code changes.
- Links in `index.html` are written `/icons/…` and `/manifest.webmanifest`; Vite rewrites them for the itch build. Paths inside the manifest are relative (`icons/…`, `./`).
- Production origin: `https://tower-defense-black.vercel.app`.
- Navy `#070a18`, gold `#ffd700`.

## Review Focus
- A linked file is missing or renamed: the page test resolves every link to a file on disk.
- An icon's real pixels differ from its declared size: the test reads the image headers.
- The itch build keeps a root-absolute link: Task 2 runs the package check.
- The maskable art is clipped by a circle: Task 2 checks it by eye under a circular mask.

### Task 1: Assets, manifest and head tags

**Files:**
- Create: `public/icons/icon.svg`, `scripts/page-identity.mjs`, `public/manifest.webmanifest`, `src/ui/pageIdentity.test.js`, and the generated `public/icons/*.png`, `public/share.jpg`
- Modify: `index.html` (head, right after `<title>`), `package.json` (script `page:identity`), `docs/licenses.md` (one table row)

- [x] **Step 1:** Write `src/ui/pageIdentity.test.js` (node environment). Parse `index.html` and the manifest from disk. Assert:
  - every `<link rel="icon|apple-touch-icon|manifest">` href resolves to a file under `public/`, and there are exactly 4 such links;
  - the description is the spec's text and equals `og:description` and the manifest's `description`;
  - `og:image` is the production origin plus a path that exists under `public/`; the file is a 1200x630 JPEG under 300 KB, and matches `og:image:width`/`height`;
  - every manifest icon path exists relative to `public/`, and each PNG's header size equals its declared `sizes`; one icon has `purpose: "maskable"`;
  - `apple-touch-icon.png` is 180x180 with no alpha channel (PNG colour type 2);
  - manifest `start_url` and `scope` are `./`, and no icon `src` starts with `/`.
- [x] **Step 2:** Run it. Expected: FAIL (no links, no manifest).
- [x] **Step 3:** Create `icon.svg`: viewBox 64, rounded square rx 12 with a navy radial gradient (`#22305c` to `#070a18`), pale tower `#c9d3e6` with a `#7f8fb0` gallery, a gold lamp of radius about 10.5 with a `#fff6c2` core, and two gold beams at opacity about 0.5. It must read at 16 px. Starting shapes: candidate A in `/private/tmp/claude-501/s/087197738915/scratchpad/pi/gen.mjs`.
- [x] **Step 4:** Create `scripts/page-identity.mjs`. It launches Playwright chromium and writes the PNGs and `share.jpg`. Square variants drop the corner radius; the maskable one also scales the art (not the background) to fit a circle of 80% of the width. The share image layout is the `og.jpg` page in the same `gen.mjs`; keep those values. Add `"page:identity": "node scripts/page-identity.mjs"`.
- [x] **Step 5:** Run `npm run page:identity`, write the manifest, add the head tags from the spec. For icons: the SVG link with `type="image/svg+xml"`, then the 32 px PNG with `sizes="32x32"`.
- [x] **Step 6:** Run the page test (PASS), `npm run lint` (0) and `npm run build` (0). Mutation check: point one icon link at a missing name, and change one declared manifest size; each must fail the test. Restore both.
- [x] **Step 7:** Add a row to the table in `docs/licenses.md`: page icons are project-made; the share image is a game screenshot with the title in Orbitron. Commit (`feat: tab icon, share preview and web manifest (#108)`).

_Landed in cf4b61c. Review: no Critical or Important findings; three minors fixed in the next commit._

### Task 2: Live proof (controller)

- [x] **Step 1:** Look at the icons at 16, 32 and 180 px, the maskable one under a circle, and the share image.
- [x] **Step 2:** Serve the production build; fetch every linked file and check status and content type; ask Chrome for manifest errors over CDP.
- [x] **Step 3:** Run the itch package check and the phone and desktop device flow; run the full suite.

_Itch package verified on desktop 17/17 and iphone 18/18; served files and manifest clean; 4,582 tests._
