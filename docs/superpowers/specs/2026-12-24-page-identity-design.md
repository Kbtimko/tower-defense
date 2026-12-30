# Page identity (#108)

Approved under the `[auto]` tier. Backlog text: "favicon, description, Open Graph image, web manifest. None exist."

## Why
#114 sends the live link to outside players. Today that link unfurls as bare text, the tab shows a blank icon, and "Add to Home Screen" gives a page thumbnail.

## What exists (checked 2026-12-24)
- `index.html` has a charset, viewport and `<title>`, nothing else. `/favicon.ico` is a 404 on the live site.
- `docs/readme/hero.jpg` (1280x620): map 10, wave 18, with HUD rails 90 px wide on each side.
- Title look: Orbitron 900, gold `#ffd700`, deep navy.
- `npm run package:itch` builds with `base: './'` and rejects root-absolute `src`/`href` URLs in the built page, so every link must survive a relative base.

## Design
- **Icon:** a beacon: pale tower, gold lamp, two light beams, on a navy rounded square. Chosen over a four-point star (reads as an AI logo) and an "L" monogram (says nothing about the game).
- **Files in `public/icons/`:** `icon.svg` (source and SVG favicon), `icon-32.png`, `apple-touch-icon.png` (180, square corners, opaque), `icon-192.png`, `icon-512.png`, `icon-maskable-512.png` (square, art inside the central 80% circle). Share image `public/share.jpg`, 1200x630.
- **Generator:** `scripts/page-identity.mjs` (`npm run page:identity`) renders all of the above from `icon.svg` and `hero.jpg` with the repo's Playwright. The outputs are committed; nothing runs at build time.
- **Share image:** `hero.jpg` cropped inside the rails, darkened towards the top, "LAST LIGHT" in the title style.
- **Manifest `public/manifest.webmanifest`:** name and short_name "Last Light", the description, `start_url` and `scope` `"./"`, `display: "fullscreen"`, `orientation: "landscape"`, background and theme `#070a18`, icons with paths relative to the manifest.
- **Head tags:** description, theme-color, icon links, apple-touch-icon, manifest, Open Graph (type, site_name, title, description, url, image, image width/height/alt) and `twitter:card` `summary_large_image`. The share image and `og:url` use the absolute production URL, because crawlers do not resolve relative ones.
- **Description:** "Hold the last station between the Veth and the inner colonies. A browser tower defense game with 10 maps, 6 tower types with branching upgrades, and 4 heroes."

## Approaches
1. **Static committed files plus a rerunnable script (chosen).** No build step, no new dependency.
2. Generate at build time: Vercel would need a browser.
3. A favicon npm plugin: a new dependency for six files.

## Non-goals
Service worker or offline play, an install prompt, `favicon.ico`, per-map share images, the itch cover.

## Edge cases
- itch build: links become `./…`; the packaging check must stay clean.
- Browsers without SVG favicons fall back to the 32 px PNG.
- Android masks icons to a circle: the maskable file keeps the art in the safe zone.
- iOS rounds corners itself and paints transparency black: the touch icon is square and opaque.
- An iPhone home-screen copy may keep its own save, separate from Safari's. Worth a line to the user; #109 (export and import) is the remedy.
- Previews sit behind Vercel login, so link previews can only be checked on production.

## Done when
The production build serves every linked file with the right type and size, Chrome parses the manifest with no errors, the itch package check passes, and a real phone-size run of the game is unchanged.
