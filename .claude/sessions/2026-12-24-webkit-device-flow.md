# 2026-12-24: WebKit in the device flow (#118)

## Done
- The device flow picks each device's engine from its Playwright descriptor, so iphone, ipad and the phone presets run in WebKit.
- The map-select audit expects the fullscreen button to be shown or hidden according to the browser's own flags.

## Learned
- The game needed no change: it passed every step in WebKit once the fullscreen expectation was right.
- Pixel failed 2 of 3 full matrix runs. The suspect was the idle WebKit browser beside it. Alternating runs cleared it: with WebKit open 6 of 6, pixel alone 6 of 6, the old code 5 of 6. The stall is older (#123).
- `npx playwright install` removes browser builds it thinks are unused; set `PLAYWRIGHT_SKIP_BROWSER_GC=1`.

## Open
- #123: the Chromium flow sometimes stalls for 30 s.
- `--screens` cannot run in WebKit while its held presses use Chromium's debugging protocol.
