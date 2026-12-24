---
name: verify
description: Use when verifying a change to tower-defense (Last Light) end to end, before claiming it works or opening a PR.
---
# Verify tower-defense (Last Light)

Phaser 3 + Vite 5 browser game, plain JS. No backend, no database, no API keys, no env vars: everything runs locally and offline, so every check below is safe in any environment. PR base branch is `visual/integration`, not `main` (`CLAUDE.md` still says `main`; it is stale. `main` is the Vercel production branch, never push to it).

## Setup
- `npm ci` (Node 20.9+). No `.env` files needed.
- Browser checks use the Playwright browser tools. Scripts under `scripts/` need `npx playwright install chromium` once.

## Start
- `npx vite --port <PORT> --strictPort` in the background; record the PID of the listening process (`lsof -nP -iTCP:<PORT> -sTCP:LISTEN`; `npx` also leaves a parent PID).
- Ready signal: log line `VITE v5.x ready` and `curl -s -o /dev/null -w "%{http_code}" http://localhost:<PORT>/` prints `200`.
- Dev-mode only debug hooks (stripped from production builds), URL: `http://localhost:<PORT>/?debug=1&map=N&wave=W&hero=ID&build=archer@0:2,mage@1:1&autosend=1`. `map` 0-9, `build` is `tower@slot[:tier[a|b]]`. Skips title and map select and drops you into a level. `window.__game` and `window.__capture` (`simMs`, `enemies`, `countdownMs`) are exposed for reading state.

## Exercise
1. Load: `curl` the page (expect 200 and `title-screen` in the HTML). Open `?debug=1&map=0&wave=2&build=archer@0:2,mage@1:1` in your own Playwright tab. Expect `#stat-wave` "2/10", HUD rails, two towers drawn, canvas visible.
2. Console: read console messages after load and after every step below. The only expected error is a `favicon.ico` 404. Any other error or page exception is a fail.
3. Gameplay: open `?debug=1&map=0&build=archer@0:2,mage@1:1`, click `#wave-btn` ("Send Wave 1"), wait ~8 s. Expect via `browser_evaluate`: `window.__capture.simMs` increasing, `#stat-kills` > 0, `#stat-gold` rising, lives unchanged. Take a screenshot: enemies on the road, towers firing.
4. Real-input first run (no debug flags): clear `localStorage` (`lastlight_save`), load `/`, click `#title-screen`. Expect the title to hide (`display:none`) and the first-run story dialog / world map (`#map-select`, `#story-dialog`) to appear; click through to map 0.
5. UI controls in a level: `#pause-btn`, `#speed-btn`, `#exit-btn` (Exit then Abandon returns to the map select), tower slots (click a pad, pick from the radial). Expect state to change and no console errors.
6. Change-specific: for a tower, enemy, wave, or balance change, use the `build=` and `wave=` params to reach it directly and read the relevant `window.__game` / DOM state. Tunable numbers live in `src/data/`.
7. Other viewports (touch/mobile changes): `browser_resize` to e.g. 390x844 and repeat 3 and 5.
8. Heavier optional harnesses (build their own server, ignore your port): `npm run matrix -- --devices desktop` (real-input flow, exits 1 on failure), `npm run capture -- --maps 0`, `npm run perf` (needs a real GPU and a quiet machine; exit 2 means the machine could not give numbers, not a code failure). `npm run balance` is report-only.

## Data safety
Nothing here touches a database, network service, email, or paid API. The only persistence is the browser's `localStorage` key `lastlight_save`; use a fresh Playwright tab, and clear it for first-run checks. Never `vercel deploy`, push to `main`, or run `npm run art` / `art:review` / `art:apply` (need a local Draw Things server and write to `assets/`), `package:itch` or `release:media` (write release artifacts) as part of verification.

## Cloud
No secrets are needed anywhere, so cloud can do everything local can, subject to a browser being available: `npm ci`, `npm test`, `npm run lint`, `npm run build`, the dev server, and the Playwright checks. `npm run perf` is meaningless without a GPU; skip it and say so.

## Done means
Report: `npm test` and `npm run lint` and `npm run build` exit codes with the raw "Test Files / Tests" summary lines; the dev-server ready line and the `curl` status; the `browser_evaluate` output from checks 1 and 3 (wave, kills, gold, simMs); console-error output (only the favicon 404 allowed); at least one screenshot of a level in play; confirmation that the port is free after stopping your server.

Known flakiness: with the machine under heavy load, `scripts/lint.test.js` (20 s) and `scripts/art/drawThings.test.js` (5 s) can time out in a full run. Re-run those files alone (`npx vitest run <file>`) before calling it a failure.
