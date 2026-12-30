# Real WebKit in the device flow (#118)

Approved under the `[auto]` tier. Backlog text: "The iphone and ipad runs use Chromium, so iPhone-only faults pass. Playwright's webkit or the iOS simulator."

## What a trial showed (2026-12-24)
- With WebKit swapped in, `npm run matrix` for iphone and ipad stops at step 4: the audit requires the fullscreen button, and the page rightly hides it where the engine has no fullscreen support, as on an iPhone.
- With only that expectation changed, both pass every step, 3 runs of 3 each, on the GPU.
- `--screens` does not work in WebKit: its held presses use Chromium's debugging protocol, and a screenshot timed out.

## Design
- **`npm run matrix` (`--flow`) runs each device in the engine its Playwright descriptor names** (`defaultBrowserType`): iphone, ipad and the phone presets in WebKit; pixel and the desktops in Chromium. `--screens` and plain captures stay on Chromium for every device.
- One browser per engine, launched only if a chosen device needs it. The macOS GPU arguments and the software-GL warning apply to Chromium only. The `GL:` line, the result line and `report.json` name the engine.
- **Fullscreen button:** required where the browser says fullscreen is available, and required to be hidden where it is not. The harness reads the browser's own flags, not the game's helper.
- README and the header of `scripts/capture.mjs` say which engine runs what, and that WebKit needs `npx playwright install webkit`.

## Approaches
1. **Playwright WebKit in the existing flow (chosen):** same steps, same command, no new dependency.
2. iOS simulator: closer to a phone, but needs Xcode, a second driver and minutes per run. Still the tool for a fault that needs iOS itself.

## Limits
Playwright's WebKit is a macOS build of Safari's engine. It shares layout, script, WebGL and touch events with an iPhone, but not iOS's audio, memory limits or browser bars. It would not have caught the decode that never answered (#178).

## Edge cases
- WebKit is not installed: the run fails with Playwright's install instruction; it never falls back to Chromium.
- Only Chromium devices chosen: WebKit is not launched, so it need not be installed.
- `--software-gl` with a WebKit device: Chromium only; WebKit ignores it.
- `--serve` (itch package) runs use the same rule.
- One engine's launch fails: every browser already open, and the server, still closes.
- Two devices on one engine share its browser.

## Done when
`npm run matrix` passes on desktop, iphone, pixel and ipad, naming the engine for each. With the game's fullscreen check broken on purpose, the iphone run fails; the old Chromium run passed.
