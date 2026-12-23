# Capture harness on the GPU — design (#79)

**Backlog:** #79 `[auto]`, raised 2026-11-21 by 4.1a. Self-approved under the `[auto]` rule.

## The ask, literally

> Capture harness renders in SwiftShader, so k = 2 slows the phone gates. Headless Chromium uses software GL, so 2x canvases cost 2-3x per frame (iphone p95 50 to 100 ms) and timing-sensitive `--screens` steps miss more often. On Metal (`--use-angle=metal --enable-gpu --ignore-gpu-blocklist`) both k hold 60 fps. Options: launch the harness on the GPU on macOS, or pin `?res=1` for timing-only steps. A one-off GPU run was tainted by host network changes, so it is unproven.

## Verified (2026-11-30, `6901eef`)

- `scripts/capture.mjs` `main` calls `chromium.launch()` with no arguments, so `--screens`, `--flow` (`npm run matrix`) and the map shots all render in SwiftShader.
- `scripts/perf.mjs` and `scripts/release-media.mjs` already launch with the three Metal flags. Each has its own copy of the list.
- `perf.mjs` reads the WebGL renderer string (`WEBGL_debug_renderer_info`) and refuses to score a SwiftShader run (`unmeasurableReason`).
- The 4.1a notes measured Metal at p95 16.8 ms at both k, on iphone and desktop1440x2.

## Design

1. **`scripts/captureCore.mjs`** gains three exports:
   - `GPU_ARGS = ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist']`.
   - `launchOptions({ platform, softwareGl }) → { args?: string[] }`. It returns `{ args: [...GPU_ARGS] }` when `platform === 'darwin'` and `softwareGl` is not set, and `{}` otherwise. Metal is macOS-only, and Chromium's default elsewhere is what ran before.
   - `gpuFallbackWarning(renderer, gpuRequested) → string | null`. When the GPU was requested and the renderer is SwiftShader or missing (`''`, `'n/a'`, `null`), it returns `GPU requested but WebGL is on <renderer, or "no WebGL renderer">: timing-sensitive steps will run slow (#79)`. Otherwise it returns null.
   - `rendererOf(browser) → Promise<string>`. It opens a blank page, reads `UNMASKED_RENDERER_WEBGL` from a probe canvas (`'n/a'` without the extension or WebGL), and closes the page.
2. **`capture.mjs`**
   - A new `--software-gl` flag sets `opts.softwareGl`. It is the escape hatch, and the A/B switch.
   - `main` launches with `launchOptions({ platform: process.platform, softwareGl: opts.softwareGl })`.
   - Right after launch it prints `GL: <renderer>`, plus the warning line when there is one. The warning does not fail the run: the harness checks layout and flow, not frame rate, and a slow renderer is exactly what ran until now.
   - The header usage line documents `--software-gl`.
3. **`perf.mjs` and `release-media.mjs`** import `GPU_ARGS` instead of their own literals. Same flags, so no behaviour change.

## Approaches

1. **The GPU by default on macOS, `--software-gl` to opt out (chosen).** The harness renders at the device's real k, the same way a phone does. It is the path the perf gate and release media already use.
2. **Pin `?res=1` for timing-only steps.** Phone runs would stop exercising k = 2 (the @2x sheets, the PreFX targets) in exactly the steps that touch timing. It hides the cost instead of removing it. Rejected.
3. **The GPU behind an opt-in flag.** The default would still be the slow path that misses, so every matrix run would need the flag. Rejected.

## Rulings (mine)

- **A fallback warns; it does not fail.** If wrong: a silent SwiftShader run can flake again. It is visible in the `GL:` line, though, and `perf.mjs` already fails on software GL where frame rate matters.
- **`GPU_ARGS` moves to one place.** Three copies of the same flags would drift. If wrong: two scripts touched for no behaviour change.
- **Screenshots will differ from SwiftShader's by GPU rasterisation**, such as anti-aliasing and filtering. No check compares pixels across runs. The hue probe reads texture data through Canvas 2D, not the GL framebuffer.

## Edge cases

| Case | Expected |
|---|---|
| darwin, no flag | `{ args: GPU_ARGS }` (a copy, so a caller can't mutate the constant) |
| darwin + `--software-gl` | `{}` |
| linux / win32 | `{}` |
| renderer `ANGLE (Apple, ANGLE Metal Renderer: …)`, GPU requested | no warning |
| renderer contains `SwiftShader`, GPU requested | warning |
| renderer `''`, `'n/a'` or `null`, GPU requested | warning naming "no WebGL renderer" |
| any renderer, GPU not requested | no warning |
| the probe page throws | `rendererOf` rejects, and `main` fails before any capture, the same as a failed launch |

## Live verification (idle host, load < 6)

- **Renderer:** base prints nothing; head prints `GL: ANGLE … Metal …`, and `--software-gl` prints SwiftShader with no warning.
- **iphone `--screens`:** base vs head, with exit code and wall time.
- **Head:** `npm run matrix` (desktop, iphone, pixel and ipad) and desktop1440 `--screens` both pass.
