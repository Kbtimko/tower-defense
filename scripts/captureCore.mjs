// Capture primitives shared by scripts/capture.mjs and scripts/release-media.mjs.
import { MAPS } from '../src/data/maps.js';
import { MAP_WAVES } from '../src/data/waves.js';
import { defaultCaptureBuild } from '../src/systems/debugCapture.js';
import { POINTER_FINE_QUERY } from '../src/data/mobile.js';
import { WORLD_WIDTH, WORLD_HEIGHT } from '../src/data/layout.js';
import { worldToPagePoint } from '../src/systems/deviceFlow.js';
import { inMiddleBand, centroidOf } from '../src/systems/releaseMedia.js';

export const MIN_ENEMIES = 3;

// Playwright rejects unknown context options, so strip ours before newContext.
export function contextOptions(device) {
  const { portrait, ...options } = device;
  return options;
}

export function captureUrl(mapId, opts) {
  const wave = opts.wave ?? Math.ceil(MAP_WAVES[mapId].length / 2);
  const params = new URLSearchParams({ debug: '1', map: String(mapId), wave: String(wave) });
  params.set('build', opts.build ?? defaultCaptureBuild(MAPS[mapId].towerSlots.length));
  if (opts.hero) params.set('hero', opts.hero);
  if (opts.autosend === true) params.set('autosend', '1');
  return { wave, path: `/?${params}` };
}

// `blockedUrl`: a run that aborts those requests on purpose expects their load
// errors, and only theirs.
export function watchProblems(page, { blockedUrl = null } = {}) {
  const problems = [];
  page.on('pageerror', e => problems.push(`pageerror: ${e.message}`));
  page.on('console', m => {
    // Headless GPU chatter (ReadPixels stalls from the screenshot itself).
    if (m.text().includes('GL Driver Message')) return;
    if (blockedUrl && m.text().startsWith('Failed to load resource') && blockedUrl.test(m.location().url)) return;
    if (m.type() === 'error' || m.type() === 'warning') problems.push(`${m.type()}: ${m.text()}`);
  });
  return problems;
}

// Waits `waitMs` of game time, then holds out for a crowd on the path,
// keeping the busiest frame seen: a strong scripted build can kill fast
// enemies before three are ever alive. Gives up at 3x the wait.
export async function shootBusiestFrame(page, waitMs, file) {
  await page.waitForFunction(() => window.__capture, null, { timeout: 30_000 });
  // Game time, not wall time: a headless browser may run well under 60 fps.
  await page.waitForFunction(ms => window.__capture.simMs >= ms, waitMs, { timeout: waitMs * 8 + 30_000, polling: 100 });
  let best = -1;
  let shotSimMs = 0;
  for (;;) {
    const c = await page.evaluate(() => ({ enemies: window.__capture.enemies, simMs: window.__capture.simMs }));
    if (c.enemies > best) {
      best = c.enemies;
      shotSimMs = c.simMs;
      await page.screenshot({ path: file });
    }
    if (best >= MIN_ENEMIES || c.simMs >= waitMs * 3) break;
    await page.waitForTimeout(150);
  }
  const { errors, towers } = await page.evaluate(() => ({ errors: window.__capture.errors, towers: window.__capture.towers }));
  return { errors, towers, enemies: best, simMs: shotSimMs };
}


const GAME_CANVAS = '#game > canvas';

// The playfield (world 0..WORLD_WIDTH x 0..WORLD_HEIGHT) in page pixels, rails and letterbox excluded.
export async function boardRect(page) {
  const pointerFine = await page.evaluate(q => matchMedia(q).matches, POINTER_FINE_QUERY);
  const box = await page.locator(GAME_CANVAS).boundingBox();
  const a = worldToPagePoint({ x: 0, y: 0 }, box, { pointerFine });
  const b = worldToPagePoint({ x: WORLD_WIDTH, y: WORLD_HEIGHT }, box, { pointerFine });
  return { x0: a.x, y0: a.y, x1: b.x, y1: b.y, pointerFine, box };
}

// Enemies on the middle of the road, centroid in page pixels. Shared by the shot and the clip.
export function middleBand(crowd, band, board) {
  const mid = crowd.filter(e => inMiddleBand(e.progress, band));
  const pts = mid.map(e => worldToPagePoint(e, board.box, { pointerFine: board.pointerFine }));
  return { count: mid.length, centroid: centroidOf(pts) };
}

// Polls game time from `fromSimMs` to `toSimMs`, scoring each frame by the enemies in the
// middle band of the road (ties: total live enemies), and keeps a screenshot of the best.
// Game time, not wall time: a headless browser may run well under 60 fps.
export async function shootBestFrame(page, { fromSimMs, toSimMs, file, midBand, label = 'shot' }) {
  await page.waitForFunction(() => window.__capture, null, { timeout: 30_000 });
  await page.waitForFunction(ms => window.__capture.simMs >= ms, fromSimMs, { timeout: fromSimMs * 8 + 30_000, polling: 100 });
  const board = await boardRect(page);
  // Wall-clock bound: a level that ends or a stalled page must fail loudly, not hang.
  const deadline = Date.now() + toSimMs * 8 + 30_000;
  let best = -1, bestTotal = -1, simMs = 0, centroid = null, total = 0, lastSimMs = 0;
  for (;;) {
    if (Date.now() > deadline) throw new Error(`${label}: sim time never reached ${toSimMs} ms (stopped at ${lastSimMs} ms)`);
    const c = await page.evaluate(() => ({ crowd: window.__capture.crowd(), simMs: window.__capture.simMs }));
    lastSimMs = c.simMs;
    const mid = middleBand(c.crowd, midBand, board);
    if (mid.count > best || (mid.count === best && c.crowd.length > bestTotal)) {
      best = mid.count; bestTotal = c.crowd.length; simMs = c.simMs; centroid = mid.centroid; total = c.crowd.length;
      await page.screenshot({ path: file });
    }
    if (c.simMs >= toSimMs) break;
    await page.waitForTimeout(150);
  }
  const { errors, towers } = await page.evaluate(() => ({ errors: window.__capture.errors, towers: window.__capture.towers }));
  return { best, total, simMs, centroid, board, errors, towers };
}

// A march's elapsed game time vs distance / speed. The caller passes two of the largest
// frames seen during the march as the tolerance: the capture write runs before the
// soldiers step (so a sample's simMs is one frame ahead of its rally state), and the
// last frame overshoots arrival.
export function marchTimeProblem({ elapsedMs, arcPx, speed, toleranceMs }) {
  const expectedMs = (arcPx / speed) * 1000;
  if (Math.abs(elapsedMs - expectedMs) <= toleranceMs) return null;
  return `march took ${Math.round(elapsedMs)} ms of game time for ${Math.round(arcPx)} px; at ${speed} px/s that is ${Math.round(expectedMs)} ± ${toleranceMs} ms`;
}

// With motion off the results run only the root rs-fade (#56a). The probe awaits that
// animation's own end instead of sleeping, so host load can't fail a correct page; the
// fade's length is checked instead of timed. `fade` is the root rs-fade as the open
// frame saw it; null means it wasn't running.
export function motionOffFadeProblem({ fadeMs, fade, leftAfter }) {
  if (fade && fade.duration !== fadeMs) return `results rs-fade runs ${fade.duration} ms with motion off, expected ${fadeMs} ms`;
  if (leftAfter.length) return `results still running [${leftAfter.join(', ')}] after rs-fade with motion off`;
  return null;
}

// Headless Chromium defaults to SwiftShader, where k = 2 frames cost 2-3x, so macOS captures ask for the Metal GPU.
export const GPU_ARGS = Object.freeze(['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist']);

// A fresh array per call, so a caller can extend its own args; the shared constant is frozen.
// The GPU switches are Chromium's; WebKit rejects them.
export function launchOptions({ platform, softwareGl = false, engine = 'chromium' }) {
  if (engine !== 'chromium' || softwareGl || platform !== 'darwin') return {};
  return { args: [...GPU_ARGS] };
}

// The flow runs a device in the engine it ships with, so iPhone-only faults show up (#118).
// Everything else stays on Chromium: --screens holds presses over its debugging protocol.
// The hand-written desktop entries name no engine.
export function engineFor(device, { flow }) {
  return (flow && device.defaultBrowserType) || 'chromium';
}

// An iPhone has no element fullscreen, so there the game must hide the button.
export function fullscreenButtonProblems({ supported, visible }) {
  if (supported === visible) return [];
  return [supported
    ? '#fullscreen-btn hidden, but the browser says fullscreen is available'
    : '#fullscreen-btn visible, but the browser says fullscreen is unavailable'];
}

// Only a GPU run needs this warning; a SwiftShader renderer on a plain run is expected.
export function gpuFallbackWarning(renderer, gpuRequested) {
  if (!gpuRequested) return null;
  const missing = !renderer || renderer === 'n/a';
  if (!missing && !/swiftshader/i.test(renderer)) return null;
  const onWhat = missing ? 'no WebGL renderer' : renderer;
  return `GPU requested but WebGL is on ${onWhat}: timing-sensitive steps will run slow (#79)`;
}

// Runs in the browser, so it must stay self-contained: no closures over Node variables.
export async function rendererOf(browser) {
  const page = await browser.newPage();
  try {
    return await page.evaluate(() => {
      const gl = document.createElement('canvas').getContext('webgl');
      const dbg = gl && gl.getExtension('WEBGL_debug_renderer_info');
      return gl && dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : 'n/a';
    });
  } finally {
    await page.close();
  }
}
