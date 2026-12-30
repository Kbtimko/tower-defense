# 2026-12-24: WebKit in the device flow (#118)

## Done
- The device flow picks each device's engine from its Playwright descriptor, so iphone, ipad and the phone presets run in WebKit.
- The map-select audit expects the fullscreen button to be shown or hidden according to the browser's own flags.

## Learned
- The game needed no change: it passed every step in WebKit once the fullscreen expectation was right.
- Pixel failed 2 of 3 full matrix runs. I blamed host load, then the idle WebKit browser beside it. A probe showed the page clock had moved 1.7 s during a 10 s wait: the Mac was asleep. All 15 failed flows that day, old code and new, had been interrupted by a sleep in `pmset -g log`.
- Counting passes and failures between builds could not find this. Recording the page state at the failure did.
- `npx playwright install` removes browser builds it thinks are unused; set `PLAYWRIGHT_SKIP_BROWSER_GC=1`.

## Open
- #123: make the harness notice a sleep. `caffeinate -i` was not enough on battery with the lid closed.
- `--screens` cannot run in WebKit while its held presses use Chromium's debugging protocol.
