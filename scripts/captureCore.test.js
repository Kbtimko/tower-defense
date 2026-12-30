// @vitest-environment node
import { describe, it, expect, vi, afterEach } from 'vitest';
import { shootBestFrame, marchTimeProblem, motionOffFadeProblem, GPU_ARGS, launchOptions, gpuFallbackWarning, rendererOf, engineFor, fullscreenButtonProblems } from './captureCore.mjs';
import { DEVICES } from './captureDevices.mjs';

afterEach(() => vi.restoreAllMocks());

// Walks the page's reported sim time up then stalls it, and moves Date.now past the
// deadline after `okChecks` loop checks.
function stalledPage(simSeq) {
  let polls = 0;
  return {
    waitForFunction: async () => {},
    waitForTimeout: async () => {},
    screenshot: async () => {},
    locator: () => ({ boundingBox: async () => ({ x: 0, y: 0, width: 1920, height: 1080 }) }),
    evaluate: async (fn) => {
      if (String(fn).includes('matchMedia')) return true;
      return { crowd: [], simMs: simSeq[Math.min(polls++, simSeq.length - 1)] };
    },
  };
}

describe('shootBestFrame deadline', () => {
  it('reports the latest simMs the page showed, not the best frame\'s', async () => {
    let calls = 0;
    vi.spyOn(Date, 'now').mockImplementation(() => (++calls <= 6 ? 0 : 1e12));
    const page = stalledPage([100, 200, 300]);
    await expect(shootBestFrame(page, { fromSimMs: 0, toSimMs: 1000, file: 'x.png', midBand: { from: 0.15, to: 0.85 }, label: 'map 1 shot' }))
      .rejects.toThrow(/map 1 shot: sim time never reached 1000 ms \(stopped at 300 ms\)/);
  });
});

describe('marchTimeProblem', () => {
  // 150 px at 60 px/s is 2500 ms of game time.
  const base = { arcPx: 150, speed: 60, toleranceMs: 200 };
  it('passes an on-speed march, and one frame either side (inclusive)', () => {
    expect(marchTimeProblem({ ...base, elapsedMs: 2500 })).toBeNull();
    expect(marchTimeProblem({ ...base, elapsedMs: 2300 })).toBeNull();
    expect(marchTimeProblem({ ...base, elapsedMs: 2700 })).toBeNull();
  });
  it('flags a march one ms past a frame late or early', () => {
    expect(marchTimeProblem({ ...base, elapsedMs: 2701 })).toMatch(/2701/);
    expect(marchTimeProblem({ ...base, elapsedMs: 2299 })).toMatch(/2299/);
  });
  it('flags a slow march (0.7x speed) and a near-teleport, naming expected and tolerance', () => {
    const slow = marchTimeProblem({ ...base, elapsedMs: 3571 });
    expect(slow).toMatch(/3571/);
    expect(slow).toMatch(/150 px/);
    expect(slow).toMatch(/2500/);
    expect(slow).toMatch(/200/);
    expect(marchTimeProblem({ ...base, elapsedMs: 17 })).toMatch(/17 ms/);
  });
});

describe('motionOffFadeProblem', () => {
  it('passes the configured fade with nothing left after it', () => {
    expect(motionOffFadeProblem({ fadeMs: 200, fade: { duration: 200 }, leftAfter: [] })).toBeNull();
  });

  it('passes a fade that had already finished before the read', () => {
    expect(motionOffFadeProblem({ fadeMs: 200, fade: null, leftAfter: [] })).toBeNull();
  });

  it('flags a fade of the wrong length', () => {
    expect(motionOffFadeProblem({ fadeMs: 200, fade: { duration: 450 }, leftAfter: [] }))
      .toBe('results rs-fade runs 450 ms with motion off, expected 200 ms');
  });

  it('flags anything still running after the fade, including a fade that never finished', () => {
    expect(motionOffFadeProblem({ fadeMs: 200, fade: { duration: 200 }, leftAfter: ['rs-stamp', 'rs-chip'] }))
      .toBe('results still running [rs-stamp, rs-chip] after rs-fade with motion off');
    expect(motionOffFadeProblem({ fadeMs: 200, fade: { duration: 200 }, leftAfter: ['rs-fade'] }))
      .toMatch(/still running \[rs-fade\]/);
  });
});

describe('launchOptions', () => {
  it('launches on the Metal GPU on macOS by default', () => {
    expect(launchOptions({ platform: 'darwin' })).toEqual({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
  });
  it('hands out a copy, not the shared GPU_ARGS', () => {
    const o = launchOptions({ platform: 'darwin' });
    expect(o.args).not.toBe(GPU_ARGS);
    o.args.push('--x');
    expect(GPU_ARGS).toHaveLength(3);
  });
  it('keeps the shared GPU_ARGS frozen and hands out an extendable copy', () => {
    expect(Object.isFrozen(GPU_ARGS)).toBe(true);
    expect(Object.isFrozen(launchOptions({ platform: 'darwin' }).args)).toBe(false);
  });
  it('keeps Chromium defaults with --software-gl or off macOS', () => {
    expect(launchOptions({ platform: 'darwin', softwareGl: true })).toEqual({});
    expect(launchOptions({ platform: 'linux' })).toEqual({});
    expect(launchOptions({ platform: 'win32' })).toEqual({});
  });
});

describe('launchOptions for WebKit', () => {
  // Playwright's WebKit rejects Chromium's switches, with or without --software-gl.
  it.each([false, true])('passes no arguments on macOS (softwareGl %s)', (softwareGl) => {
    expect(launchOptions({ platform: 'darwin', softwareGl, engine: 'webkit' })).toEqual({});
  });
});

describe('engineFor', () => {
  const flowEngines = {
    desktop: 'chromium', desktop1440: 'chromium', desktop1440x2: 'chromium', desktop1080: 'chromium',
    phone844: 'webkit', phone932: 'webkit', iphone: 'webkit', pixel: 'chromium', ipad: 'webkit',
  };
  it('has an expectation for every device', () => {
    expect(Object.keys(flowEngines).sort()).toEqual(Object.keys(DEVICES).sort());
  });
  it.each(Object.entries(flowEngines))('runs the %s flow in %s', (name, engine) => {
    expect(engineFor(DEVICES[name], { flow: true })).toBe(engine);
  });
  // --screens drives held presses over Chromium's debugging protocol.
  it.each(Object.keys(DEVICES))('keeps %s on Chromium outside the flow', (name) => {
    expect(engineFor(DEVICES[name], { flow: false })).toBe('chromium');
  });
});

describe('fullscreenButtonProblems', () => {
  it('passes a button shown where fullscreen is available', () => {
    expect(fullscreenButtonProblems({ supported: true, visible: true })).toEqual([]);
  });
  it('passes a button hidden where it is not', () => {
    expect(fullscreenButtonProblems({ supported: false, visible: false })).toEqual([]);
  });
  it('flags a button missing where fullscreen is available', () => {
    expect(fullscreenButtonProblems({ supported: true, visible: false }))
      .toEqual(['#fullscreen-btn hidden, but the browser says fullscreen is available']);
  });
  it('flags a button shown where fullscreen is not available', () => {
    expect(fullscreenButtonProblems({ supported: false, visible: true }))
      .toEqual(['#fullscreen-btn visible, but the browser says fullscreen is unavailable']);
  });
});

describe('gpuFallbackWarning', () => {
  const metal = 'ANGLE (Apple, ANGLE Metal Renderer: Apple M4, Unspecified Version)';
  const swift = 'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)';
  it('is silent on a hardware renderer', () => {
    expect(gpuFallbackWarning(metal, true)).toBeNull();
  });
  it('names a SwiftShader renderer when the GPU was requested', () => {
    expect(gpuFallbackWarning(swift, true)).toBe(`GPU requested but WebGL is on ${swift}: timing-sensitive steps will run slow (#79)`);
  });
  it.each(['', 'n/a', null, undefined])('says "no WebGL renderer" for %j', (r) => {
    expect(gpuFallbackWarning(r, true)).toBe('GPU requested but WebGL is on no WebGL renderer: timing-sensitive steps will run slow (#79)');
  });
  it('is silent when the GPU was not requested', () => {
    expect(gpuFallbackWarning(swift, false)).toBeNull();
    expect(gpuFallbackWarning('n/a', false)).toBeNull();
  });
});

describe('rendererOf', () => {
  it('reads the renderer on a fresh page and closes it', async () => {
    const page = { evaluate: vi.fn(async () => 'GPU-X'), close: vi.fn(async () => {}) };
    const browser = { newPage: vi.fn(async () => page) };
    await expect(rendererOf(browser)).resolves.toBe('GPU-X');
    expect(page.close).toHaveBeenCalledTimes(1);
  });
  it('closes the page and rejects when the probe throws', async () => {
    const page = { evaluate: vi.fn(async () => { throw new Error('probe broke'); }), close: vi.fn(async () => {}) };
    await expect(rendererOf({ newPage: async () => page })).rejects.toThrow('probe broke');
    expect(page.close).toHaveBeenCalledTimes(1);
  });
});
